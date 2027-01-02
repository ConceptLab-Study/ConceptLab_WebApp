import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, fieldClass, smallButton, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { RecursionTree, type CallTreeNode } from '../../../visualizers/recursion/RecursionTree';
import { plural } from '../../../utils/format';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeDc, traceDc, type DcId, type DcInput, type LevelRow } from './solver';
import { CLOSEST_LIMITS, generatePoints, parsePoints, pointsToText } from './closest';
import { KARATSUBA_LIMITS } from './karatsuba';
import { ClosestPlotView } from './ClosestPlot';

interface Patch { base?: string; exp?: string; list?: string; points?: string; x?: string; y?: string }
const EXAMPLES: Record<DcId, readonly { label: string; patch: Patch }[]> = {
  power: [{ label: '2 to the 10', patch: { base: '2', exp: '10' } }, { label: '3 to the 13', patch: { base: '3', exp: '13' } }, { label: 'Exponent 0', patch: { base: '5', exp: '0' } }, { label: '2 to the 15', patch: { base: '2', exp: '15' } }],
  maxsub: [{ label: 'Textbook', patch: { list: '-2 1 -3 4 -1 2 1 -5 4' } }, { label: 'All negative', patch: { list: '-4 -2 -7 -1' } }, { label: 'All positive', patch: { list: '3 1 4 1 5' } }, { label: 'One number', patch: { list: '7' } }],
  inversions: [{ label: 'Textbook', patch: { list: '8 4 2 1' } }, { label: 'Already sorted', patch: { list: '1 2 3 4 5' } }, { label: 'Mixed', patch: { list: '2 4 1 3 5' } }, { label: 'Equal numbers', patch: { list: '3 3 3' } }],
  closest: [
    { label: 'Spread out (12)', patch: { points: pointsToText(generatePoints('uniform', 12, 7)) } },
    { label: 'Clustered (20)', patch: { points: pointsToText(generatePoints('clustered', 20, 11)) } },
    { label: 'Nearly a line (15)', patch: { points: pointsToText(generatePoints('collinear', 15, 5)) } },
    { label: 'Same x for all', patch: { points: '5 1\n5 9\n5 4\n5 5.5\n5 7' } },
    { label: 'Three points', patch: { points: '0 0\n3 4\n1 1' } },
  ],
  karatsuba: [
    { label: '1234 × 5678', patch: { x: '1234', y: '5678' } },
    { label: '8 digits each', patch: { x: '12345678', y: '87654321' } },
    { label: '999999999 × 999999999', patch: { x: '999999999', y: '999999999' } },
    { label: 'Different sizes', patch: { x: '123456789', y: '42' } },
    { label: 'With zeros', patch: { x: '100200300', y: '400500' } },
  ],
};

function ints(text: string): number[] {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  return parts.map((p) => { const v = Number(p); if (!Number.isFinite(v)) throw new Error(`"${p}" is not a number`); return v; });
}
const num = (t: string, what: string) => { if (t.trim() === '') throw new Error(`Enter ${what}`); const v = Number(t); if (!Number.isFinite(v)) throw new Error(`"${t.trim()}" is not a number`); return v; };

/** Calls, base cases and (for Karatsuba) the widest operand on each level of the call tree. */
function LevelTable({ rows }: { rows: readonly LevelRow[] }) {
  const digits = rows.some((r) => r.digits !== undefined);
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-card">
      <table aria-label="Calls on each level" className="w-full text-center text-sm text-slate-900">
        <caption className="px-2 py-1 text-left text-xs text-slate-600">All levels of the run</caption>
        <thead><tr className="bg-slate-100 text-slate-700"><th className="px-2 py-1">Level</th><th className="px-2 py-1">Calls</th><th className="px-2 py-1">Base cases</th>{digits && <th className="px-2 py-1">Widest number (digits)</th>}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.level} className="border-t border-slate-200"><td className="px-2 py-1">{r.level}</td><td className="px-2 py-1">{r.calls}</td><td className="px-2 py-1">{r.base}</td>{digits && <td className="px-2 py-1">{r.digits}</td>}</tr>)}</tbody>
      </table>
    </div>
  );
}

const check = 'h-4 w-4 accent-brand-700';

export function DivideConquerPage() {
  const [id, setId] = useState<DcId>('power');
  const [base, setBase] = useState('2');
  const [exp, setExp] = useState('10');
  const [list, setList] = useState('-2 1 -3 4 -1 2 1 -5 4');
  const [points, setPoints] = useState(EXAMPLES.closest[0].patch.points!);
  const [kx, setKx] = useState('1234');
  const [ky, setKy] = useState('5678');
  const [cutoff, setCutoff] = useState('1');
  const [shown, setShown] = useState('3');
  const [kind, setKind] = useState<'uniform' | 'clustered' | 'collinear'>('uniform');
  const [count, setCount] = useState('15');
  const [seed, setSeed] = useState(1);
  const [zoomPart, setZoomPart] = useState(true);
  const [magnifier, setMagnifier] = useState(false);
  const [magZoom, setMagZoom] = useState(5);
  const algo = ALGORITHMS[id];

  type Made = { input: DcInput; trace: ReturnType<typeof traceDc> } | { error: string };
  const made = useMemo((): Made => {
    try {
      const input: DcInput = id === 'power' ? { id, base: num(base, 'the base'), exp: num(exp, 'the exponent') }
        : id === 'closest' ? { id, points: parsePoints(points) }
          : id === 'karatsuba' ? { id, x: num(kx, 'the first number'), y: num(ky, 'the second number'), cutoff: Number(cutoff), shown: Number(shown) }
            : { id: id as 'maxsub' | 'inversions', list: ints(list) } as DcInput;
      return { input, trace: traceDc(input) };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, base, exp, list, points, kx, ky, cutoff, shown]);
  const ok = 'trace' in made ? made : null;
  const trace = ok ? ok.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && trace && step) {
    const st = step.state;
    const finalNodes = trace.steps[total - 1].state.nodes;
    const treeNodes: CallTreeNode[] = finalNodes.map((f, i) => {
      const c = st.nodes[i];
      return { label: f.label, parent: f.parent, status: c ? c.status : 'hidden', result: c && c.status === 'done' ? c.result : null };
    });
    const tones: Record<number, CellTone> = {};
    if (st.range) for (let i = st.range[0]; i <= st.range[1]; i++) tones[i] = 'done';
    if (st.range && st.mid !== null) { tones[st.mid] = 'active'; }
    const pointers: Record<number, string> = {};
    if (st.range) { pointers[st.range[0]] = 'lo'; pointers[st.range[1]] = st.range[0] === st.range[1] ? 'lo/hi' : 'hi'; if (st.mid !== null && st.mid !== st.range[0] && st.mid !== st.range[1]) pointers[st.mid] = 'mid'; }
    const r = trace.result;
    const isList = id === 'maxsub' || id === 'inversions';
    view = {
      answer: describeDc(id, r, ok.input),
      visual: (
        <div className="space-y-3">
          {isList && <ArrayStrip items={st.arr.map(String)} tones={tones} pointers={pointers} label={id === 'inversions' ? 'List (merged parts become sorted)' : 'List'} />}
          {id === 'closest' && st.plot && (<>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-800">
              <label className="flex items-center gap-2"><input type="checkbox" className={check} checked={zoomPart} onChange={(e) => setZoomPart(e.target.checked)} />Zoom to the current part</label>
              <label className="flex items-center gap-2"><input type="checkbox" className={check} checked={magnifier} onChange={(e) => setMagnifier(e.target.checked)} />Magnifier (move over the picture)</label>
              {magnifier && (
                <span className="flex items-center gap-1" role="group" aria-label="Magnifier zoom">
                  <button type="button" className={smallButton} aria-label="Less zoom" onClick={() => setMagZoom((z) => Math.max(2, z / 1.3))}>−</button>
                  <span className="w-10 text-center tabular-nums">{magZoom.toFixed(0)}x</span>
                  <button type="button" className={smallButton} aria-label="More zoom" onClick={() => setMagZoom((z) => Math.min(40, z * 1.3))}>+</button>
                </span>
              )}
            </div>
            <ClosestPlotView plot={st.plot} zoomPart={zoomPart} magnifier={magnifier} magZoom={magZoom} onMagZoom={setMagZoom} final={st.status === 'done'} />
          </>)}
          {id === 'karatsuba' && st.calc && <pre aria-label="Calculation at this step" className="whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-card p-3 font-mono text-sm leading-relaxed text-slate-900">{st.calc}</pre>}
          <RecursionTree nodes={treeNodes} label="Call tree" />
          {r.levels && <LevelTable rows={r.levels} />}
        </div>
      ),
      legend: id === 'closest' ? <>
        <Swatch className="border-blue-300 bg-blue-100">current part</Swatch>
        <Swatch className="border-amber-600 bg-amber-300">strip point</Swatch>
        <Swatch className="border-red-700 bg-red-500">best pair so far</Swatch>
        <Swatch className="border-brand-700 bg-brand-300">running now (tree)</Swatch>
        <Swatch className="border-slate-500 bg-slate-200">finished (tree)</Swatch>
      </> : <>
        <Swatch className="border-brand-700 bg-brand-300">running now</Swatch>
        <Swatch className="border-amber-600 bg-amber-100">waiting for its calls</Swatch>
        <Swatch className="border-slate-500 bg-slate-200">finished (= answer)</Swatch>
      </>,
      counters: (<>
        <Stat label="Calls so far">{st.calls}</Stat>
        <Stat label="Call depth">{st.depth}</Stat>
        <Stat label="Status">{st.status === 'done' ? 'Done' : 'Computing'}</Stat>
        <Stat label={id === 'closest' ? 'Brute-force check' : 'Simple-method check'}>{r.check ? 'PASS' : 'FAIL'}</Stat>
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}. This run made ${plural(r.calls, 'call')} with a deepest recursion of ${r.depth}.`,
    };
  }

  const set = (i: number) => {
    const p = EXAMPLES[id][i].patch;
    if (p.base !== undefined) setBase(p.base);
    if (p.exp !== undefined) setExp(p.exp);
    if (p.list !== undefined) setList(p.list);
    if (p.points !== undefined) setPoints(p.points);
    if (p.x !== undefined) setKx(p.x);
    if (p.y !== undefined) setKy(p.y);
  };
  const generate = () => {
    const n = Math.min(CLOSEST_LIMITS.max, Math.max(CLOSEST_LIMITS.min, Math.round(Number(count)) || 15));
    setPoints(pointsToText(generatePoints(kind, n, seed * 7919)));
    setSeed(seed + 1);
  };
  return (
    <AlgoLayout
      title="Divide and conquer"
      intro="Split a problem into smaller copies of itself, solve those, and combine the answers. The call tree shows every call and its answer."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<DcId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        {id === 'power' && (
          <div className="grid max-w-md grid-cols-2 gap-3">
            <Field label="Base" hint={`${LIMITS.baseMin} to ${LIMITS.baseMax}`} value={base} onChange={setBase} inputMode="numeric" />
            <Field label="Exponent" hint={`0 to ${LIMITS.expMax}`} value={exp} onChange={setExp} inputMode="numeric" />
          </div>
        )}
        {(id === 'maxsub' || id === 'inversions') && <Field label="Numbers" hint={`up to ${LIMITS.items}, each from -${LIMITS.value} to ${LIMITS.value}`} value={list} onChange={setList} />}
        {id === 'closest' && (<>
          <Field label="Points" hint={`one point per line as "x y", ${CLOSEST_LIMITS.min} to ${CLOSEST_LIMITS.max} points`} value={points} onChange={setPoints} multiline rows={6} />
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-slate-700">Kind of random points
              <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={`${fieldClass} mt-1 block`}>
                <option value="uniform">Spread out</option><option value="clustered">Clustered</option><option value="collinear">Nearly a line</option>
              </select>
            </label>
            <label className="text-sm text-slate-700">How many
              <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" className={`${fieldClass} mt-1 block w-20`} />
            </label>
            <button type="button" className={smallButton} onClick={generate}>New random points</button>
          </div>
        </>)}
        {id === 'karatsuba' && (<>
          <div className="grid max-w-md grid-cols-2 gap-3">
            <Field label="First number" hint={`up to ${KARATSUBA_LIMITS.digits} digits`} value={kx} onChange={setKx} inputMode="numeric" />
            <Field label="Second number" hint={`up to ${KARATSUBA_LIMITS.digits} digits`} value={ky} onChange={setKy} inputMode="numeric" />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-slate-700">Base case (digits)
              <select value={cutoff} onChange={(e) => setCutoff(e.target.value)} className={`${fieldClass} mt-1 block`}>{KARATSUBA_LIMITS.cutoffs.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="text-sm text-slate-700">Levels shown
              <select value={shown} onChange={(e) => setShown(e.target.value)} className={`${fieldClass} mt-1 block`}>{KARATSUBA_LIMITS.shown.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          </div>
        </>)}
        <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={set} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
