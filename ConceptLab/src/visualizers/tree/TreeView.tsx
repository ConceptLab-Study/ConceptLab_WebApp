export type TreeViewTone = 'idle' | 'visited' | 'found' | 'new' | 'removed' | 'unbalanced' | 'red' | 'black';

interface Props {
  values: readonly number[];
  left: readonly (number | null)[];
  right: readonly (number | null)[];
  /** Heights, used only when `showHeights` is on (AVL). */
  h: readonly number[];
  root: number | null;
  tone: readonly TreeViewTone[];
  current: number | null;
  showHeights: boolean;
  /** Optional text for each node instead of its value (for example "?" before a value is known). */
  labels?: readonly string[] | null;
  summary: string;
}

const R = 17;
const DX = 46; // horizontal space for one node (in-order position)
const DY = 62;
const PAD = 30;

const FILL: Record<TreeViewTone, { fill: string; stroke: string; dash?: string }> = {
  idle: { fill: 'var(--viz-idle)', stroke: 'var(--viz-idle-line)' },
  visited: { fill: 'var(--viz-done)', stroke: 'var(--viz-primary)' },
  found: { fill: 'var(--viz-warn)', stroke: 'var(--viz-amber)' },
  new: { fill: 'var(--viz-info)', stroke: 'var(--viz-info-line)' },
  removed: { fill: 'var(--viz-bad)', stroke: 'var(--viz-bad-line)', dash: '4 3' },
  unbalanced: { fill: 'var(--viz-warn)', stroke: 'var(--viz-amber)' },
  red: { fill: 'var(--viz-bad)', stroke: 'var(--viz-bad-line)' },
  black: { fill: 'var(--viz-black)', stroke: 'var(--viz-ink)' },
};

/** A binary tree: each node sits at its in-order position across and its depth down. It draws only what it is given. */
export function TreeView({ values, left, right, h, root, tone, current, showHeights, labels, summary }: Props) {
  const pos = new Map<number, { x: number; y: number }>();
  const seen = new Set<number>();
  let rank = 0;
  let maxDepth = 0;
  const place = (t: number | null, depth: number) => {
    if (t === null || seen.has(t)) return; // the guard keeps a broken tree from looping
    seen.add(t);
    place(left[t], depth + 1);
    pos.set(t, { x: PAD + rank * DX + DX / 2, y: PAD + depth * DY });
    rank++;
    maxDepth = Math.max(maxDepth, depth);
    place(right[t], depth + 1);
  };
  place(root, 0);
  const W = Math.max(260, PAD * 2 + Math.max(rank, 1) * DX);
  const H = PAD * 2 + (rank === 0 ? 0 : maxDepth) * DY + (showHeights ? 22 : 8);
  const height = (t: number | null) => (t === null ? 0 : h[t]);

  return (
    <div className="overflow-x-auto pb-1">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="max-w-none text-slate-700">
        {[...pos.keys()].map((t) =>
          [left[t], right[t]].map((c, k) => {
            if (c === null || !pos.has(c)) return null;
            const a = pos.get(t)!;
            const b = pos.get(c)!;
            return <line key={`${t}-${k}`} data-testid="tree-edge" data-from={t} data-to={c} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-slate-400" strokeWidth="2" strokeLinecap="round" />;
          }),
        )}
        {[...pos.entries()].map(([t, p]) => {
          const tn = tone[t] ?? 'idle';
          const st = FILL[tn];
          const bal = height(left[t]) - height(right[t]);
          return (
            <g key={t} data-testid="tree-node" data-tone={tn} data-value={values[t]} data-current={current === t ? 'true' : undefined}>
              <circle cx={p.x} cy={p.y} r={R} fill={st.fill} stroke={current === t ? 'var(--viz-primary)' : st.stroke} strokeWidth={current === t ? 4 : 2} strokeDasharray={st.dash} />
              <text x={p.x} y={p.y + 5} fontSize="14" fontWeight="600" textAnchor="middle" fill={tn === 'black' ? '#ffffff' : 'var(--viz-ink)'}>{labels?.[t] ?? values[t]}</text>
              {showHeights && (
                <text x={p.x} y={p.y + R + 14} fontSize="10" textAnchor="middle" fill={Math.abs(bal) > 1 ? 'var(--viz-amber)' : 'currentColor'} fontWeight={Math.abs(bal) > 1 ? 700 : 400}>
                  {`h${h[t]} b${bal > 0 ? '+' : ''}${bal}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
