import { useMemo, useState } from 'react';
import { AlgorithmPicker, ErrorBox, ExampleButtons, Field } from '../../../components/algo-ui/AlgoLayout';
import { VizPlot } from '../../../visualizers/charts/VizPlot';
import type { FieldDef } from '../../statistics/shared/StatsPage';
import { Equation, Prose } from './Tex';
import type { Block, Solution } from './solution';

export interface MathConfig<Id extends string> {
  title: string;
  intro: string;
  ids: readonly Id[];
  names: Readonly<Record<Id, string>>;
  summaries: Readonly<Record<Id, string>>;
  fields: readonly FieldDef[];
  examples: readonly { label: string; id: Id; patch: Readonly<Record<string, string>> }[];
  solve: (id: Id, values: Readonly<Record<string, string>>) => Solution;
}

const eqCount = (bs: readonly Block[]) => bs.filter((b) => b.t === 'eq').length;
function Blocks({ blocks, start }: { blocks: readonly Block[]; start: number }) {
  let k = start;
  return <>{blocks.map((b, i) => {
    if (b.t === 'p') return <p key={i}><Prose text={b.text} /></p>;
    if (b.t === 'eq') return <Equation key={i} tex={b.tex} num={++k} />;
    return (
      <div key={i} className="overflow-x-auto">
        <table className="mx-auto my-1 border-collapse text-sm" data-testid="solution-table">
          <thead><tr>{b.headers.map((h, j) => <th key={j} className="border-b-2 border-black px-3 py-1 text-center font-semibold"><Prose text={h} /></th>)}</tr></thead>
          <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} className="border-b border-neutral-300 px-3 py-1 text-center"><Prose text={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  })}</>;
}

/** Textbook layout for the maths pages: Given, Required, Solution (numbered equations), Answer, figures. No code, no playback. */
export function MathPage<Id extends string>({ config }: { config: MathConfig<Id> }) {
  const [id, setId] = useState<Id>(config.ids[0]);
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(config.fields.map((f) => [f.key, f.initial])));
  const made = useMemo((): { sol: Solution } | { error: string } => {
    try { return { sol: config.solve(id, form) }; } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid input' }; }
  }, [config, id, form]);
  const shown = config.fields.filter((f) => !f.for || f.for.includes(id));
  const pick = (i: number) => { const e = config.examples[i]; setId(e.id); setForm((p) => ({ ...p, ...e.patch })); };
  const sol = 'sol' in made ? made.sol : null;
  const h2 = 'mt-4 border-b border-neutral-400 pb-0.5 text-lg font-semibold';
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold">{config.title}</h1>
        <p className="mt-1 max-w-prose text-slate-700">{config.intro}</p>
      </header>
      <AlgorithmPicker ids={config.ids} names={config.names} value={id} onChange={setId} summary={config.summaries[id]} />
      <section aria-label="Input" className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {shown.map((f) => <div key={f.key} className={f.multiline ? 'sm:col-span-2' : ''}><Field label={f.label} hint={f.hint} value={form[f.key]} onChange={(v) => setForm((q) => ({ ...q, [f.key]: v }))} multiline={f.multiline} rows={f.rows} /></div>)}
        </div>
        <ExampleButtons labels={config.examples.map((e) => e.label)} onPick={pick} />
      </section>
      {'error' in made && <ErrorBox>{made.error}</ErrorBox>}
      {sol && (
        <article aria-label="Solution" className="space-y-2 rounded-md border border-neutral-300 bg-white px-5 py-4 text-[17px] leading-relaxed text-neutral-900" style={{ fontFamily: '"Times New Roman", Times, "Liberation Serif", serif' }}>
          <h2 className={h2}>Given</h2>
          <Blocks blocks={sol.given} start={0} />
          <h2 className={h2}>Required</h2>
          <Blocks blocks={sol.required} start={eqCount(sol.given)} />
          <h2 className={h2}>Solution</h2>
          <Blocks blocks={sol.steps} start={eqCount(sol.given) + eqCount(sol.required)} />
          {sol.figures.map((f, i) => (
            <figure key={i} className="my-3" data-testid="figure">
              <VizPlot state={{ plot: f.plot, table: null, results: [], status: 'done' }} />
              <figcaption className="text-center text-sm">Fig. {i + 1}. <Prose text={f.caption} /></figcaption>
            </figure>
          ))}
          <section aria-label="Answer" className="mt-4 rounded border-2 border-neutral-800 px-4 py-2">
            <h2 className="font-semibold">Answer</h2>
            <Blocks blocks={sol.answer} start={eqCount(sol.given) + eqCount(sol.required) + eqCount(sol.steps)} />
          </section>
        </article>
      )}
    </main>
  );
}
