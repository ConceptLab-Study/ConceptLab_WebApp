import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { BankersTable } from '../../../visualizers/tables/BankersTable';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeBankers, traceBankers, type BankersId, type Request } from './solver';

interface Form { alloc: string; max: string; avail: string; proc: string; req: string }

const BOOK = { alloc: '0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2', max: '7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3' };
const EXAMPLES: readonly { label: string; id?: BankersId; patch: Partial<Form> }[] = [
  { label: 'Textbook: safe', id: 'safety', patch: { ...BOOK, avail: '3 3 2' } },
  { label: 'Nothing free: unsafe', id: 'safety', patch: { ...BOOK, avail: '0 0 0' } },
  { label: 'Request granted', id: 'request', patch: { ...BOOK, avail: '3 3 2', proc: '1', req: '1 0 2' } },
  { label: 'Free but unsafe', id: 'request', patch: { ...BOOK, avail: '3 3 2', proc: '4', req: '3 3 0' } },
  { label: 'More than declared', id: 'request', patch: { ...BOOK, avail: '3 3 2', proc: '1', req: '5 0 0' } },
];
const INITIAL: Form = { ...BOOK, avail: '3 3 2', proc: '1', req: '1 0 2' };

function rows(text: string, name: string): number[][] {
  return text.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l, i) => l.split(/[\s,]+/).map((p) => {
    const v = Number(p);
    if (!Number.isFinite(v)) throw new Error(`"${p}" in ${name}, row ${i + 1}, is not a number`);
    return v;
  }));
}

export function BankersPage() {
  const [id, setId] = useState<BankersId>('safety');
  const [form, setForm] = useState<Form>(INITIAL);
  const algo = ALGORITHMS[id];
  const set = (k: keyof Form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  type Made = { request: Request | undefined; trace: ReturnType<typeof traceBankers> } | { error: string };
  const made = useMemo((): Made => {
    try {
      const matrix = { alloc: rows(form.alloc, 'Allocation'), max: rows(form.max, 'Max'), avail: rows(form.avail, 'Available')[0] ?? [] };
      let request: Request | undefined;
      if (id === 'request') {
        if (form.proc.trim() === '' || !Number.isFinite(Number(form.proc))) throw new Error('The process must be a number');
        request = { process: Number(form.proc), amount: rows(form.req, 'Request')[0] ?? [] };
      }
      return { request, trace: traceBankers(id, matrix, request) };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, form]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state;
    const verdictText = st.verdict === 'safe' ? 'Safe' : st.verdict === 'unsafe' ? 'Unsafe' : st.verdict === 'granted' ? 'Granted' : st.verdict === 'denied' ? 'Denied' : 'Checking';
    view = {
      answer: describeBankers(id, ok.trace.result, ok.request),
      visual: (
        <div className="space-y-3">
          <BankersTable processes={st.processes} resources={st.resources} alloc={st.alloc} max={st.max} need={st.need} finish={st.finish} current={st.current} short={st.short} order={st.order} />
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-2"><dt className="text-slate-600">Available</dt><dd className="font-mono" aria-label="Available">({st.avail.join(', ')})</dd></div>
            <div className="flex gap-2"><dt className="text-slate-600">Work</dt><dd className="font-mono" aria-label="Work">{st.work ? `(${st.work.join(', ')})` : '–'}</dd></div>
            <div className="flex gap-2"><dt className="text-slate-600">Safe order so far</dt><dd className="font-mono">{st.order.length ? st.order.map((i) => `P${i}`).join(' → ') : '–'}</dd></div>
          </dl>
        </div>
      ),
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">process being tried</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">resource that is short</Swatch>
        <Swatch className="border-slate-300 bg-slate-200">finished</Swatch>
      </>,
      counters: (<>
        <Stat label="Pass">{st.pass}</Stat>
        <Stat label="Finished">{st.order.length} of {st.processes.length}</Stat>
        <Stat label="Verdict">{verdictText}</Stat>
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}. Here ${st.processes.length} processes and ${st.resources.length} resource types.`,
    };
  }

  const pick = (i: number) => {
    const e = EXAMPLES[i];
    if (e.id) setId(e.id);
    setForm((p) => ({ ...p, ...e.patch }));
  };
  const hint = `one process per line, ${LIMITS.resources} numbers at most`;
  return (
    <AlgoLayout
      title="Banker's algorithm"
      intro="Decide whether a set of processes can always finish without deadlock, and whether a new request is safe to grant."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<BankersId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Allocation" hint={`${hint}, up to ${LIMITS.processes} processes`} value={form.alloc} onChange={set('alloc')} multiline rows={5} maxLength={120} />
          <Field label="Max" hint="same shape as Allocation" value={form.max} onChange={set('max')} multiline rows={5} maxLength={120} />
          <div className="space-y-3">
            <Field label="Available" hint="free units of each resource" value={form.avail} onChange={set('avail')} />
            {id === 'request' && <>
              <Field label="Process" hint="number, 0 for P0" value={form.proc} onChange={set('proc')} inputMode="numeric" />
              <Field label="Request" hint="units of each resource" value={form.req} onChange={set('req')} />
            </>}
          </div>
        </div>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
