export interface HeadPoint {
  pos: number;
  kind: 'start' | 'serve' | 'edge' | 'jump';
}

interface Props {
  /** Where the head has been, in order, starting with its first position. */
  path: readonly HeadPoint[];
  /** Number of cylinders; the horizontal axis runs from 0 to size - 1. */
  size: number;
  /** Requests still waiting, drawn as small marks on the axis. */
  pending: readonly number[];
  /** A jump that is not counted in the total is drawn dashed in a different colour. */
  jumpsCounted: boolean;
}

const W = 640;
const PAD = 28;
const ROW = 26;

/** Head-movement chart: cylinders run left to right, time runs downwards. It only draws what it is given. */
export function HeadPath({ path, size, pending, jumpsCounted }: Props) {
  const x = (pos: number) => PAD + (pos / (size - 1)) * (W - 2 * PAD);
  const y = (i: number) => PAD + i * ROW;
  const H = PAD + Math.max(path.length - 1, 1) * ROW + PAD;
  const summary = `Head path: ${path.map((p) => p.pos).join(', then ')}`;
  return (
    <div className="overflow-x-auto pb-1">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[520px] max-w-3xl text-slate-700">
        <line x1={PAD} x2={W - PAD} y1={PAD - 14} y2={PAD - 14} stroke="currentColor" strokeWidth="1" opacity="0.4" />
        <text x={PAD} y={PAD - 20} fontSize="11" textAnchor="middle" fill="currentColor">0</text>
        <text x={W - PAD} y={PAD - 20} fontSize="11" textAnchor="middle" fill="currentColor">{size - 1}</text>
        {pending.map((p, i) => (
          <line key={`p${i}`} x1={x(p)} x2={x(p)} y1={PAD - 18} y2={PAD - 10} stroke="var(--viz-amber)" strokeWidth="2" />
        ))}
        {path.slice(1).map((pt, i) => {
          const from = path[i];
          const dashed = pt.kind === 'jump';
          return (
            <line
              key={i}
              x1={x(from.pos)} y1={y(i)} x2={x(pt.pos)} y2={y(i + 1)}
              stroke={dashed ? (jumpsCounted ? 'var(--viz-bad-line)' : 'var(--viz-muted)') : 'var(--viz-primary)'}
              strokeWidth="2"
              strokeDasharray={dashed ? '5 4' : undefined}
            />
          );
        })}
        {path.map((pt, i) => (
          <g key={i}>
            <circle cx={x(pt.pos)} cy={y(i)} r={pt.kind === 'start' ? 5 : 4} fill={pt.kind === 'start' ? 'var(--viz-ink-2)' : pt.kind === 'serve' ? 'var(--viz-primary)' : 'var(--viz-surface)'} stroke={pt.kind === 'serve' || pt.kind === 'start' ? 'none' : 'var(--viz-bad-line)'} strokeWidth="2" />
            <text x={x(pt.pos) + (pt.pos > size / 2 ? -9 : 9)} y={y(i) + 4} fontSize="11" textAnchor={pt.pos > size / 2 ? 'end' : 'start'} fill="currentColor">{pt.pos}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
