import type { StackCard } from '../stacks/StackVisualizer';

interface Props {
  /** Front first, rear last. */
  items: readonly StackCard[];
  /** An item that has just left from the front, shown beside the queue. */
  removed?: StackCard | null;
  /** Reserve this many cells so the layout does not jump as the queue grows. */
  minSlots?: number;
  label?: string;
}

/** Queue visualizer: items run left to right, the front on the left. It only draws what it is given. */
export function QueueVisualizer({ items, removed = null, minSlots = 5, label = 'Queue' }: Props) {
  const slots = Math.max(minSlots, items.length);
  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <ol tabIndex={0} aria-label={`${label}, front first`} className="flex gap-1 overflow-x-auto border-y-2 border-slate-400 py-1.5 pl-1.5">
          {Array.from({ length: slots }, (_, i) => {
            const card = items[i];
            if (!card) return <li key={i} aria-hidden="true" className="size-12 shrink-0 rounded border border-dashed border-slate-200" />;
            const isFront = i === 0;
            return (
              <li
                key={i}
                className={`flex size-12 shrink-0 items-center justify-center rounded border font-mono text-lg transition-colors duration-150 motion-reduce:transition-none ${
                  card.tone === 'bad' ? 'border-rose-200 bg-rose-100 text-rose-800' : isFront ? 'border-brand-hover bg-brand-700 text-white' : 'border-brand-200 bg-brand-50 text-slate-900'
                }`}
              >
                {card.label}
              </li>
            );
          })}
        </ol>
        <div className="mt-1 flex gap-1 pl-1.5 text-xs font-medium text-brand-text" aria-hidden="true">
          {Array.from({ length: slots }, (_, i) => (
            <span key={i} className="w-12 shrink-0 text-center">{items.length > 0 && i === 0 ? 'front' : i === items.length - 1 ? 'rear' : ''}</span>
          ))}
        </div>
        {items.length === 0 && <p className="mt-1 text-xs text-slate-500">empty</p>}
      </div>
      <div className="min-h-12 w-24 shrink-0" aria-live="off">
        {removed && (
          <div className="rounded border border-dashed border-slate-400 px-3 py-1.5 text-center font-mono text-slate-700">
            <div className="text-lg">{removed.label}</div>
            <div className="text-xs">left the queue</div>
          </div>
        )}
      </div>
    </div>
  );
}
