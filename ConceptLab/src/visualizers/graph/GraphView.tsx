export type GraphNodeTone = 'unseen' | 'frontier' | 'current' | 'done';
export type GraphEdgeTone = 'idle' | 'tree' | 'skipped' | 'candidate';

export interface GraphViewEdge { from: number; to: number; w: number }

interface Props {
  names: readonly string[];
  edges: readonly GraphViewEdge[];
  directed: boolean;
  showWeights: boolean;
  nodeTone: readonly GraphNodeTone[];
  edgeTone: readonly GraphEdgeTone[];
  /** The edge being looked at right now. */
  currentEdge: number | null;
  /** A short text under each vertex, such as its distance. */
  labels?: readonly string[];
}

const W = 520;
const H = 340;
const R = 18;

const EDGE_STYLE: Record<GraphEdgeTone, { stroke?: string; width: number; dash?: string; className?: string }> = {
  idle: { width: 2, className: 'stroke-slate-400' },
  tree: { stroke: 'var(--viz-primary)', width: 4 },
  skipped: { stroke: 'var(--viz-bad-line)', width: 2, dash: '5 4' },
  candidate: { stroke: 'var(--viz-amber)', width: 3 },
};

/** Vertices on a circle, edges as lines. It only draws what it is given: the algorithm decides every colour. */
export function GraphView({ names, edges, directed, showWeights, nodeTone, edgeTone, currentEdge, labels }: Props) {
  const n = names.length;
  const pos = names.map((_, i) => {
    if (n === 1) return { x: W / 2, y: H / 2 };
    if (n === 2) return { x: W / 2 + (i === 0 ? -150 : 150), y: H / 2 };
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: W / 2 + 190 * Math.cos(a), y: H / 2 + 118 * Math.sin(a) };
  });
  const has = new Set(edges.map((e) => `${e.from}>${e.to}`));
  const dash = directed ? '→' : '–';
  const summary = `Graph with ${n} vertices and ${edges.length} edges: ${edges.map((e) => `${names[e.from]}${dash}${names[e.to]}${showWeights ? ` (${e.w})` : ''}`).join(', ') || 'none'}`;

  return (
    <div className="overflow-x-auto pb-1">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-xl text-slate-700">
        {edges.map((e, i) => {
          const a = pos[e.from];
          const b = pos[e.to];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const px = -uy;
          const py = ux;
          // two directed edges between the same pair are drawn side by side so both stay visible
          // (the perpendicular flips with the direction, so the same offset puts the two edges on opposite sides)
          const side = directed && has.has(`${e.to}>${e.from}`) ? 7 : 0;
          const x1 = a.x + ux * R + px * side;
          const y1 = a.y + uy * R + py * side;
          const x2 = b.x - ux * R + px * side;
          const y2 = b.y - uy * R + py * side;
          const st = EDGE_STYLE[edgeTone[i] ?? 'idle'];
          const mx = (x1 + x2) / 2 + px * (side === 0 ? 11 : side * 1.6);
          const my = (y1 + y2) / 2 + py * (side === 0 ? 11 : side * 1.6);
          return (
            <g key={i} data-testid="edge" data-tone={edgeTone[i]}>
              {currentEdge === i && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--viz-warn-line)" strokeWidth="9" strokeLinecap="round" opacity="0.55" />}
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={st.stroke} className={st.className} strokeWidth={st.width} strokeDasharray={st.dash} strokeLinecap="round" />
              {directed && (
                <polygon
                  points={`${x2},${y2} ${x2 - ux * 11 + px * 5},${y2 - uy * 11 + py * 5} ${x2 - ux * 11 - px * 5},${y2 - uy * 11 - py * 5}`}
                  fill={st.stroke ?? 'currentColor'}
                  className={st.className ? 'fill-slate-400 stroke-none' : undefined}
                />
              )}
              {showWeights && (
                <g>
                  <rect x={mx - 11} y={my - 8} width="22" height="16" rx="3" className="fill-slate-50 stroke-slate-300" />
                  <text x={mx} y={my + 4} fontSize="11" textAnchor="middle" className="fill-slate-800">{e.w}</text>
                </g>
              )}
            </g>
          );
        })}
        {names.map((name, i) => {
          const t = nodeTone[i] ?? 'unseen';
          const circle =
            t === 'current' ? { fill: 'var(--viz-primary)', stroke: 'var(--viz-primary)', cls: '' }
            : t === 'done' ? { fill: 'var(--viz-done)', stroke: 'var(--viz-primary)', cls: '' }
            : t === 'frontier' ? { fill: 'var(--viz-front)', stroke: 'var(--viz-primary-2)', cls: '' }
            : { fill: 'var(--viz-idle)', stroke: 'var(--viz-idle-line)', cls: '' };
          return (
            <g key={i} data-testid="vertex" data-tone={t}>
              <circle cx={pos[i].x} cy={pos[i].y} r={R} fill={circle.fill} stroke={circle.stroke} className={circle.cls} strokeWidth={t === 'unseen' ? 2 : 3} />
              <text x={pos[i].x} y={pos[i].y + 4.5} fontSize="13" fontWeight="600" textAnchor="middle" fill={t === 'current' ? '#ffffff' : 'var(--viz-ink)'}>{name}</text>
              {labels?.[i] !== undefined && labels[i] !== '' && (
                <text x={pos[i].x} y={pos[i].y + R + 14} fontSize="11" textAnchor="middle" fill="currentColor">{labels[i]}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
