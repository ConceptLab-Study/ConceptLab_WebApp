import { layoutCallTree } from './layout';

export type CallStatus = 'hidden' | 'waiting' | 'active' | 'done' | 'hit';
export interface CallTreeNode {
  label: string;
  /** Index of the parent node, or -1 for the root. A parent must come before its children. */
  parent: number;
  status: CallStatus;
  /** Shown under the label once the call has finished. */
  result?: string | null;
}

const W = 52;
const H = 40;
const GAP_X = 10;
const GAP_Y = 30;

// Fixed hex fills with dark text so the picture reads the same in dark mode.
const FILL: Record<Exclude<CallStatus, 'hidden'>, { fill: string; stroke: string }> = {
  waiting: { fill: 'var(--viz-warn)', stroke: 'var(--viz-warn-line)' },
  active: { fill: 'var(--viz-active)', stroke: 'var(--viz-primary)' },
  done: { fill: 'var(--viz-grid)', stroke: 'var(--viz-axis)' },
  hit: { fill: 'var(--viz-good)', stroke: 'var(--viz-good-line)' },
};

/**
 * A recursion tree: one box per call, children below their parent. Pass the whole final tree with each node's
 * current status; nodes that have not been called yet use 'hidden' (they keep their place so the picture does not jump).
 */
export function RecursionTree({ nodes, label = 'Recursion tree' }: { nodes: readonly CallTreeNode[]; label?: string }) {
  const pos = layoutCallTree(nodes.map((n) => n.parent));
  const cols = Math.max(1, ...pos.map((p) => p.col + 1));
  const depth = Math.max(0, ...pos.map((p) => p.depth));
  const width = cols * (W + GAP_X);
  const height = (depth + 1) * (H + GAP_Y);
  const cx = (i: number) => pos[i].col * (W + GAP_X) + W / 2 + GAP_X / 2;
  const top = (i: number) => pos[i].depth * (H + GAP_Y) + 2;
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-card p-2">
      <svg role="img" aria-label={label} width={width} height={height + 4} className="mx-auto block max-w-none">
        {nodes.map((n, i) => n.parent >= 0 && n.status !== 'hidden' && (
          <line key={`e${i}`} x1={cx(n.parent)} y1={top(n.parent) + H} x2={cx(i)} y2={top(i)} stroke="var(--viz-idle-line)" strokeWidth={1.5} />
        ))}
        {nodes.map((n, i) => n.status !== 'hidden' && (
          <g key={i} data-testid="call-node" data-status={n.status}>
            <rect x={cx(i) - W / 2} y={top(i)} width={W} height={H} rx={6} fill={FILL[n.status].fill} stroke={FILL[n.status].stroke} strokeWidth={n.status === 'active' ? 2.5 : 1.5} />
            <text x={cx(i)} y={top(i) + 16} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--viz-ink)">{n.label}</text>
            <text x={cx(i)} y={top(i) + 32} textAnchor="middle" fontSize={12} fill="var(--viz-ink)">{n.result != null ? `= ${n.result}` : n.status === 'hit' ? 'memo' : '…'}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
