import type { XlatState } from '../../modules/algorithms/address-translation/solver';

const KINDS = {
  ok: { background: 'var(--viz-active)', color: 'var(--viz-ink)', borderColor: 'var(--viz-primary)' },
  hit: { background: 'var(--viz-good)', color: 'var(--viz-ink)', borderColor: 'var(--viz-good-line)' },
  fault: { background: 'var(--viz-bad)', color: 'var(--viz-bad-ink)', borderColor: 'var(--viz-bad-line)' },
  idle: { background: 'var(--viz-idle-2)', color: 'var(--viz-ink)', borderColor: 'var(--viz-grid-2)' },
} as const;
const th = 'px-3 py-1 text-center text-xs font-medium text-slate-700';

/** A page table or segment table with the row in use highlighted, the TLB, and the translations finished so far. Fixed fills keep it readable in both themes. */
export function TranslationTable({ state, label }: { state: XlatState; label: string }) {
  const s = state;
  return (
    <div className="space-y-3">
      {s.now && <p className="text-sm text-slate-700">Translating <span className="font-mono font-semibold text-slate-900">{s.now}</span></p>}
      <div className="flex flex-wrap items-start gap-6">
        <div className="overflow-x-auto">
          <table aria-label={label} className="border-collapse text-sm">
            <thead><tr>{s.header.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {s.rows.map((row, i) => {
                const kind = i === s.active && s.activeKind ? s.activeKind : 'idle';
                return (
                  <tr key={i} data-testid="xlat-row" data-state={kind}>
                    {row.map((c, j) => <td key={j} style={KINDS[kind]} className="min-w-12 border px-3 py-1 text-center font-mono">{c}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {s.tlbCapacity > 0 && (
          <div>
            <table aria-label="TLB" className="border-collapse text-sm">
              <caption className="pb-1 text-left text-xs font-medium text-slate-700">TLB (oldest first)</caption>
              <thead><tr><th className={th}>Page</th><th className={th}>Frame</th></tr></thead>
              <tbody>
                {Array.from({ length: s.tlbCapacity }, (_, i) => {
                  const e = s.tlb[i];
                  return (
                    <tr key={i} data-testid="tlb-row">
                      <td style={KINDS.idle} className="min-w-12 border px-3 py-1 text-center font-mono">{e ? e.page : ''}</td>
                      <td style={KINDS.idle} className="min-w-12 border px-3 py-1 text-center font-mono">{e ? e.frame : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <table aria-label="Translations so far" className="border-collapse text-sm">
        <thead><tr><th className={th}>Address</th><th className={th}>Physical</th><th className={th}>Result</th></tr></thead>
        <tbody>
          {s.done.length === 0 && <tr><td colSpan={3} className="px-3 py-1 text-xs text-slate-600">None yet</td></tr>}
          {s.done.map((d, i) => (
            <tr key={i} data-testid="xlat-done">
              <td style={KINDS.idle} className="border px-3 py-1 text-center font-mono">{d.input}</td>
              <td style={KINDS[d.outcome]} className="border px-3 py-1 text-center font-mono">{d.output}</td>
              <td style={KINDS.idle} className="border px-3 py-1 text-center text-xs">{d.outcome === 'ok' ? 'translated' : d.outcome === 'hit' ? 'TLB hit' : 'fault'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
