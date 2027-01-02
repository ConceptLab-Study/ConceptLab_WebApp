export interface StackCard {
  label: string;
  sublabel?: string;
  tone?: 'default' | 'bad';
}

interface Props {
  /** Bottom first, top last. */
  items: readonly StackCard[];
  /** An item that has just been taken off, shown beside the stack. */
  popped?: StackCard | null;
  /** Reserve this many rows so the layout does not jump as the stack grows. */
  minSlots?: number;
  label?: string;
}

/** Stack visualizer: the top of the stack is drawn at the top. It only draws what it is given. */
export function StackVisualizer({ items, popped = null, minSlots = 3, label = 'Stack' }: Props) {
  const slots = Math.max(minSlots, items.length);
  const rows = Array.from({ length: slots }, (_, r) => {
    const fromBottom = slots - 1 - r; // row 0 is the top-most slot
    return items[fromBottom] ?? null;
  });
  const topIndex = items.length - 1;
  return (
    <div className="flex items-start gap-4">
      <div className="w-40">
        <ul tabIndex={0} aria-label={`${label}, top first`} className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-b-md border-x-2 border-b-2 border-slate-400 p-1.5">
          {rows.map((card, r) => {
            const fromBottom = slots - 1 - r;
            if (!card) return <li key={r} aria-hidden="true" className="h-10 rounded border border-dashed border-slate-200" />;
            const isTop = fromBottom === topIndex;
            return (
              <li
                key={r}
                className={`flex h-10 items-center gap-2 rounded border px-2.5 font-mono transition-colors duration-150 motion-reduce:transition-none ${
                  card.tone === 'bad' ? 'border-rose-200 bg-rose-100 text-rose-800' : isTop ? 'border-brand-hover bg-brand-700 text-white' : 'border-brand-200 bg-brand-50 text-slate-900'
                }`}
              >
                <span className="min-w-4 text-center text-lg">{card.label}</span>
                {card.sublabel && <span className="flex-1 text-xs opacity-80">{card.sublabel}</span>}
                {isTop && <span className="ml-auto font-sans text-xs font-medium">top</span>}
              </li>
            );
          })}
        </ul>
        {items.length === 0 && <p className="mt-1 text-center text-xs text-slate-500">empty</p>}
      </div>
      <div className="min-h-10 pt-1" aria-live="off">
        {popped && (
          <div className="rounded border border-dashed border-slate-400 px-3 py-1.5 text-center font-mono text-slate-700">
            <div className="text-lg">{popped.label}</div>
            <div className="text-xs">{popped.sublabel ? `${popped.sublabel}, ` : ''}popped</div>
          </div>
        )}
      </div>
    </div>
  );
}
