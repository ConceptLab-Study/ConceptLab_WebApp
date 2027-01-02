import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { AlignedRows, type AlignedRow } from '../../../visualizers/arrays/AlignedRows';
import type { CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { plural } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_PATTERN, MAX_TEXT, RK_BASE, RK_MOD, describeMatches, traceKmp, traceRabinKarp,
  type KmpState, type MatchId, type RkState,
} from './solver';

const EXAMPLES = [
  { label: 'One match', text: 'ABABDABACDABABCABAB', pattern: 'ABABCABAB' },
  { label: 'Overlapping matches', text: 'AAAAA', pattern: 'AA' },
  { label: 'Many fall-backs', text: 'AAAAAAAAB', pattern: 'AAAB' },
  { label: 'Not found', text: 'HELLO WORLD', pattern: 'WORD' },
  { label: 'One letter', text: 'banana', pattern: 'a' },
  { label: 'Spurious hash hit', text: 'AHT BAT CAT', pattern: 'CAT' },
] as const;

type Run =
  | { id: 'kmp'; trace: ReturnType<typeof traceKmp> }
  | { id: 'rabin-karp'; trace: ReturnType<typeof traceRabinKarp> };
type Made = { run: Run } | { error: string };

function kmpRows(st: KmpState): { rows: AlignedRow[]; legend: React.ReactNode } {
  const m = st.pattern.length;
  const lpsItems = st.lps.map((v) => (v === null ? '?' : String(v)));
  const lpsTones: Record<number, CellTone> = {};
  st.lps.forEach((v, i) => { lpsTones[i] = v === null ? 'default' : 'done'; });
  const cmpTone: CellTone = st.outcome === 'mismatch' ? 'bad' : 'active';
  const legend = (
    <>
      <Swatch className="border-brand-hover bg-brand-700">characters being compared (matching)</Swatch>
      <Swatch className="border-rose-200 bg-rose-100">mismatch</Swatch>
      <Swatch className="border-brand-200 bg-brand-50">already matched</Swatch>
    </>
  );

  if (st.phase === 'table') {
    const tones: Record<number, CellTone> = {};
    const pointers: Record<number, string> = {};
    if (st.cmp) {
      tones[st.cmp.a] = cmpTone;
      tones[st.cmp.b] = cmpTone;
      pointers[st.cmp.b] = 'len';
      pointers[st.cmp.a] = st.cmp.a === st.cmp.b ? 'i/len' : 'i';
    }
    return {
      rows: [
        { label: 'Pattern', items: st.pattern, tones, pointers },
        { label: 'Failure table (lps)', items: lpsItems, tones: lpsTones },
      ],
      legend,
    };
  }

  if (st.phase === 'done') {
    const tones: Record<number, CellTone> = {};
    st.matches.forEach((s) => { for (let k = 0; k < m; k++) tones[s + k] = 'done'; });
    return { rows: [{ label: 'Text', items: st.text, tones }], legend };
  }

  const cmp = st.cmp ?? { a: 0, b: 0 };
  const shift = st.cmp ? cmp.a - cmp.b : 0;
  const textTones: Record<number, CellTone> = {};
  const patTones: Record<number, CellTone> = {};
  st.matches.forEach((s) => { for (let k = 0; k < m; k++) textTones[s + k] = 'done'; });
  if (st.cmp) {
    const whole = st.outcome === 'found';
    for (let k = 0; k < cmp.b; k++) { textTones[shift + k] = whole ? 'active' : 'done'; patTones[k] = whole ? 'active' : 'done'; }
    textTones[cmp.a] = whole ? 'active' : cmpTone;
    patTones[cmp.b] = whole ? 'active' : cmpTone;
  }
  return {
    rows: [
      { label: 'Text', items: st.text, tones: textTones, pointers: st.cmp ? { [cmp.a]: 'i' } : {} },
      { label: 'Pattern', items: st.pattern, tones: patTones, pointers: st.cmp ? { [cmp.b]: 'j' } : {}, offset: shift },
      { label: 'Failure table (lps)', items: lpsItems, tones: lpsTones, offset: shift, indices: false },
    ],
    legend,
  };
}

function rkRows(st: RkState): { rows: AlignedRow[]; legend: React.ReactNode } {
  const m = st.pattern.length;
  const textTones: Record<number, CellTone> = {};
  const patTones: Record<number, CellTone> = {};
  st.matches.forEach((s) => { for (let k = 0; k < m; k++) textTones[s + k] = 'done'; });
  if (st.start !== null && st.phase === 'scan') {
    const tone: CellTone = st.outcome === 'differ' || st.outcome === 'spurious' ? 'bad' : 'active';
    for (let k = 0; k < m; k++) { textTones[st.start + k] = tone; patTones[k] = tone; }
  }
  const rows: AlignedRow[] = [{ label: 'Text', items: st.text, tones: textTones }];
  if (st.start !== null && st.phase === 'scan') rows.push({ label: 'Pattern', items: st.pattern, tones: patTones, offset: st.start });
  else if (st.phase === 'setup') rows.push({ label: 'Pattern', items: st.pattern });
  return {
    rows,
    legend: (
      <>
        <Swatch className="border-brand-hover bg-brand-700">window being checked, or a match</Swatch>
        <Swatch className="border-rose-200 bg-rose-100">window rejected</Swatch>
        <Swatch className="border-brand-200 bg-brand-50">earlier match</Swatch>
      </>
    ),
  };
}

export function StringMatchingPage() {
  const [id, setId] = useState<MatchId>('kmp');
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const [pattern, setPattern] = useState<string>(EXAMPLES[0].pattern);
  const algo = ALGORITHMS[id];

  const made = useMemo((): Made => {
    try {
      return { run: id === 'kmp' ? { id, trace: traceKmp(text, pattern) } : { id, trace: traceRabinKarp(text, pattern) } };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, text, pattern]);
  const run = 'run' in made ? made.run : null;
  const total = run ? run.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = run ? run.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (run && step) {
    const n = [...text].length;
    const m = [...pattern].length;
    const base = { code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total };
    if (run.id === 'kmp') {
      const st = step.state as KmpState;
      const r = run.trace.result;
      const { rows, legend } = kmpRows(st);
      view = {
        ...base,
        answer: describeMatches(r.matches),
        visual: <AlignedRows rows={rows} />,
        legend,
        counters: (<>
          <Stat label="Phase">{st.phase === 'table' ? 'Building the table' : st.phase === 'search' ? 'Searching' : 'Done'}</Stat>
          <Stat label="Comparisons">{st.comparisons}</Stat>
          <Stat label="Matches found">{st.matches.length}</Stat>
          <Stat label="Table">{st.lps.every((v) => v !== null) ? `[${st.lps.join(', ')}]` : 'in progress'}</Stat>
        </>),
        complexity: `${algo.name}: time ${algo.time}, extra space ${algo.space}. For this text of ${n} and pattern of ${m}, the search made ${plural(r.comparisons, 'comparison')}. Checking every start position directly could take up to ${(n - m + 1 > 0 ? (n - m + 1) * m : 0)}.`,
      };
    } else {
      const st = step.state as RkState;
      const r = run.trace.result;
      const { rows, legend } = rkRows(st);
      view = {
        ...base,
        answer: describeMatches(r.matches),
        visual: <AlignedRows rows={rows} />,
        legend,
        counters: (<>
          <Stat label="Hash (base, mod)">{RK_BASE}, {RK_MOD}</Stat>
          <Stat label="Pattern hash">{st.patternHash ?? '–'}</Stat>
          <Stat label="Window hash">{st.windowHash ?? '–'}</Stat>
          <Stat label="Windows checked">{st.hashChecks}</Stat>
          <Stat label="Character checks">{st.charChecks}</Stat>
          <Stat label="Spurious hits">{st.spurious}</Stat>
          <Stat label="Matches found">{st.matches.length}</Stat>
        </>),
        complexity: `${algo.name}: time ${algo.time}, extra space ${algo.space}. For this text of ${n} and pattern of ${m}, ${plural(r.hashChecks, 'window')} were hashed and only ${plural(r.charChecks, 'window')} needed a character-by-character check${r.spurious ? ` (${plural(r.spurious, 'spurious hit')})` : ''}.`,
      };
    }
  }

  return (
    <AlgoLayout
      title="String matching"
      intro="Find every place a pattern occurs in a text, without re-reading the text: KMP uses a failure table, Rabin-Karp compares hashes."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<MatchId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Text" hint={`up to ${MAX_TEXT} characters`} value={text} onChange={setText} placeholder="For example ABABDABACD" />
          <Field label="Pattern" hint={`up to ${MAX_PATTERN}`} value={pattern} onChange={setPattern} placeholder="For example ABAB" />
        </div>
        <p className="text-xs text-slate-600">Capital and small letters are different, and a space counts as a character (shown as ␣).</p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setText(EXAMPLES[i].text); setPattern(EXAMPLES[i].pattern); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
