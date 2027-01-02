import type { SyncState } from '../../modules/algorithms/synchronization/solver';

const FILL = {
  ready: { background: 'var(--viz-idle-2)', color: 'var(--viz-ink)', borderColor: 'var(--viz-grid-2)' },
  running: { background: 'var(--viz-active)', color: 'var(--viz-ink)', borderColor: 'var(--viz-primary)' },
  blocked: { background: 'var(--viz-bad)', color: 'var(--viz-bad-ink)', borderColor: 'var(--viz-bad-line)' },
  eating: { background: 'var(--viz-good)', color: 'var(--viz-ink)', borderColor: 'var(--viz-good-line)' },
} as const;

/** Threads (with their next instruction), semaphores with their waiting queues, and the buffer. Fixed fills keep it readable in both themes. */
export function SyncBoard({ state }: { state: SyncState }) {
  const s = state;
  return (
    <div className="space-y-3">
      <ul aria-label="Threads" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {s.threads.map((t, i) => {
          const kind = t.status === 'blocked' ? 'blocked' : t.status === 'eating' ? 'eating' : i === s.current ? 'running' : 'ready';
          return (
            <li key={t.name} data-testid="sync-thread" data-state={t.status} style={FILL[kind]} className="rounded-md border px-3 py-2 text-sm">
              <div className="font-semibold">{t.name}</div>
              <div className="font-mono text-xs">next: {t.next}</div>
              <div className="text-xs">{t.status === 'blocked' ? `blocked on ${t.blockedOn}` : t.status === 'eating' ? 'eating' : 'ready'}{t.holds.length ? ` · holds ${t.holds.join(', ')}` : ''}</div>
            </li>
          );
        })}
      </ul>
      {s.buffer && (
        <div>
          <div className="mb-1 text-xs font-medium text-slate-700">Buffer ({s.buffer.items} of {s.buffer.capacity})</div>
          <ol aria-label="Buffer" className="flex gap-1">
            {Array.from({ length: s.buffer.capacity }, (_, i) => (
              <li key={i} data-testid="buffer-slot" data-filled={i < s.buffer!.items} style={i < s.buffer!.items ? { background: 'var(--viz-warn)', color: 'var(--viz-ink)', borderColor: 'var(--viz-warn-line)' } : FILL.ready} className="flex h-9 w-9 items-center justify-center rounded border font-mono text-xs">{i < s.buffer!.items ? 'item' : ''}</li>
            ))}
          </ol>
        </div>
      )}
      <table aria-label="Semaphores" className="border-collapse text-sm">
        <thead><tr>{['Semaphore', 'Value', 'Waiting'].map((h) => <th key={h} className="px-3 py-1 text-center text-xs font-medium text-slate-700">{h}</th>)}</tr></thead>
        <tbody>
          {s.sems.map((m) => (
            <tr key={m.name} data-testid="sync-sem">
              <td style={FILL.ready} className="border px-3 py-1 font-mono">{m.name}</td>
              <td style={m.value === 0 ? FILL.blocked : FILL.ready} className="border px-3 py-1 text-center font-mono">{m.value}</td>
              <td style={FILL.ready} className="min-w-24 border px-3 py-1 font-mono text-xs">{m.queue.length ? m.queue.join(', ') : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
