import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { TranslationTable } from '../../../visualizers/tables/TranslationTable';
import { ALGORITHMS, ALGORITHM_IDS, LIMITS, describeXlat, tracePaging, traceSegmentation, type XlatId } from './solver';

interface Form { size: string; table: string; tlb: string; addrs: string; segs: string; refs: string }
const EXAMPLES: readonly { label: string; id: XlatId; patch: Partial<Form> }[] = [
  { label: 'Paging basics', id: 'paging', patch: { size: '64', table: '5 2 7 0', addrs: '10, 70, 130, 255' } },
  { label: 'Page fault', id: 'paging', patch: { size: '64', table: '5 - 7 0', addrs: '70, 130, 400' } },
  { label: 'TLB hits', id: 'tlb', patch: { size: '64', table: '5 2 7 0', tlb: '2', addrs: '10, 20, 70, 30, 130, 75, 10' } },
  { label: 'TLB thrashing', id: 'tlb', patch: { size: '64', table: '5 2 7 0', tlb: '2', addrs: '10, 70, 130, 10, 70, 130' } },
  { label: 'Segments', id: 'segmentation', patch: { segs: '1400 1000\n6300 400\n4300 400\n3200 1100\n4700 1000', refs: '0:53, 1:852, 2:1222, 3:500' } },
  { label: 'Past the limit', id: 'segmentation', patch: { segs: '1000 200\n5000 100', refs: '0:199, 0:200, 1:99, 1:100, 4:0' } },
];
const INITIAL: Form = { size: '64', table: '5 2 7 0', tlb: '2', addrs: '10, 70, 130, 255', segs: '1400 1000\n6300 400\n4300 400\n3200 1100\n4700 1000', refs: '0:53, 1:852, 2:1222, 3:500' };

const nums = (text: string, what: string) => text.split(/[\s,;]+/).filter(Boolean).map((p) => {
  const v = Number(p);
  if (!Number.isFinite(v)) throw new Error(`"${p}" in ${what} is not a number`);
  return v;
});

export function AddressTranslationPage() {
  const [id, setId] = useState<XlatId>('paging');
  const [form, setForm] = useState<Form>(INITIAL);
  const algo = ALGORITHMS[id];
  const set = (k: keyof Form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  const made = useMemo(() => {
    try {
      if (id === 'segmentation') {
        const segments = form.segs.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean).map((l, i) => {
          const p = nums(l, `segment table row ${i + 1}`);
          if (p.length !== 2) throw new Error(`Segment table row ${i + 1} needs two numbers: base and limit`);
          return { base: p[0], limit: p[1] };
        });
        const refs = form.refs.split(/[\s,;]+/).filter(Boolean).map((r) => {
          const m = /^(\d+):(\d+)$/.exec(r);
          if (!m) throw new Error(`"${r}" is not segment:offset, for example 2:150`);
          return { seg: Number(m[1]), offset: Number(m[2]) };
        });
        return { trace: traceSegmentation(segments, refs) };
      }
      const frames = form.table.split(/[\s,;]+/).filter(Boolean).map((t) => {
        if (t === '-' || t === '–') return null;
        const v = Number(t);
        if (!Number.isFinite(v)) throw new Error(`"${t}" in the page table is not a frame number (use - for a page not in memory)`);
        return v;
      });
      return { trace: tracePaging(id, Number(form.size), frames, nums(form.addrs, 'the addresses'), Number(form.tlb)) };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [id, form]);
  const trace = 'trace' in made ? made.trace : null;
  const total = trace ? trace.steps.length : 0;
  const exec = useExecution(total);
  const step = trace ? trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (trace && step) {
    const st = step.state;
    view = {
      answer: describeXlat(id, trace.result),
      visual: <TranslationTable state={st} label={id === 'segmentation' ? 'Segment table' : 'Page table'} />,
      legend: <>
        <Swatch className="border-brand-hover bg-brand-300">translated</Swatch>
        {id === 'tlb' && <Swatch className="border-green-700 bg-green-300">TLB hit</Swatch>}
        <Swatch className="border-rose-700 bg-rose-100">fault</Swatch>
      </>,
      counters: (<>
        <Stat label="Done">{st.done.length} of {trace.result.outputs.length}</Stat>
        <Stat label="Faults">{st.faults}</Stat>
        {id === 'tlb' && <Stat label="TLB hits">{st.hits}</Stat>}
        {id === 'tlb' && <Stat label="TLB misses">{st.misses}</Stat>}
      </>),
      code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total,
      complexity: `${algo.name}: time ${algo.time}, space ${algo.space}.`,
    };
  }
  const pick = (i: number) => { const e = EXAMPLES[i]; setId(e.id); setForm((p) => ({ ...p, ...e.patch })); };
  return (
    <AlgoLayout
      title="Paging and segmentation"
      intro="See how the hardware turns a logical address into a physical one, and when it stops with a fault."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<XlatId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        {id === 'segmentation' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Segment table" hint={`one segment per line: base limit, up to ${LIMITS.segments}`} value={form.segs} onChange={set('segs')} multiline rows={5} maxLength={120} />
            <Field label="References" hint="segment:offset, separated by commas" value={form.refs} onChange={set('refs')} maxLength={120} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Page size" hint={`power of 2, ${LIMITS.minPage} to ${LIMITS.maxPage}`} value={form.size} onChange={set('size')} inputMode="numeric" maxLength={5} />
            <Field label="Page table" hint="frame of page 0, 1, 2 ... use - if not in memory" value={form.table} onChange={set('table')} maxLength={60} />
            {id === 'tlb' && <Field label="TLB size" hint={`1 to ${LIMITS.tlb}`} value={form.tlb} onChange={set('tlb')} inputMode="numeric" maxLength={2} />}
            <Field label="Addresses" hint="logical addresses, separated by commas" value={form.addrs} onChange={set('addrs')} maxLength={100} />
          </div>
        )}
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={pick} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
