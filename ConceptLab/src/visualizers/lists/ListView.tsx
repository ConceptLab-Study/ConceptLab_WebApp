export type ListViewTone = 'idle' | 'new' | 'found' | 'done' | 'removed';

interface Props {
  values: readonly number[];
  next: readonly (number | null)[];
  /** One array of node ids per row. */
  rows: readonly (readonly number[])[];
  rowLabels: readonly string[];
  tone: readonly ListViewTone[];
  /** Named pointers; a pointer at null is listed in the table beside the drawing, not drawn on a node. */
  ptrs: readonly { name: string; at: number | null }[];
  /** Plain-text version of the list, used as the picture's description. */
  summary: string;
}

const BW = 52; // node width
const BH = 34;
const PITCH = 84;
const ROW_H = 130;
const LEFT = 44;
const TOP = 72; // y of the first row's centre

const FILL: Record<ListViewTone, { fill: string; stroke: string; dash?: string }> = {
  idle: { fill: 'var(--viz-idle)', stroke: 'var(--viz-idle-line)' },
  new: { fill: 'var(--viz-info)', stroke: 'var(--viz-info-line)' },
  found: { fill: 'var(--viz-done)', stroke: 'var(--viz-primary)' },
  done: { fill: 'var(--viz-done)', stroke: 'var(--viz-primary)' },
  removed: { fill: 'var(--viz-bad)', stroke: 'var(--viz-bad-line)', dash: '4 3' },
};

/** A small filled triangle at (x, y) pointing along (dx, dy). */
const head = (x: number, y: number, dx: number, dy: number): string => {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const s = 8;
  const px = -uy;
  const py = ux;
  return `${x},${y} ${x - ux * s + px * 4},${y - uy * s + py * 4} ${x - ux * s - px * 4},${y - uy * s - py * 4}`;
};

/** Boxes with a value and a pointer cell, and arrows for every next pointer. It draws only what it is given. */
export function ListView({ values, next, rows, rowLabels, tone, ptrs, summary }: Props) {
  const maxLen = Math.max(1, ...rows.map((r) => r.length));
  const W = LEFT + maxLen * PITCH + 20;
  const H = rows.length * ROW_H + 24;
  const pos = new Map<number, { x: number; y: number; row: number }>();
  rows.forEach((r, ri) => r.forEach((id, c) => pos.set(id, { x: LEFT + c * PITCH + BW / 2, y: TOP + ri * ROW_H, row: ri })));
  const labelsAt = new Map<number, string[]>();
  for (const p of ptrs) if (p.at !== null) labelsAt.set(p.at, [...(labelsAt.get(p.at) ?? []), p.name]);

  const arrow = (from: number, to: number) => {
    const a = pos.get(from)!;
    const b = pos.get(to)!;
    const faded = tone[from] === 'removed';
    const cls = `fill-none ${faded ? 'stroke-slate-300' : 'stroke-slate-500'}`;
    const headCls = faded ? 'fill-slate-300' : 'fill-slate-500';
    const sx = a.x + BW / 2 - 10; // centre of the pointer cell
    let d: string;
    let hx: number;
    let hy: number;
    let dx: number;
    let dy: number;
    if (a.row !== b.row) {
      const down = b.row > a.row;
      hx = b.x - BW / 2 + 9; // the left end of the node, so the arrow does not cross the pointer label above its middle
      hy = b.y + (down ? -BH / 2 - 1 : BH / 2 + 1);
      d = `M ${sx} ${a.y} L ${hx} ${hy}`;
      dx = hx - sx;
      dy = hy - a.y;
    } else {
      const span = Math.abs(to - from) && Math.abs(rows[a.row].indexOf(to) - rows[a.row].indexOf(from));
      const fwd = rows[a.row].indexOf(to) > rows[a.row].indexOf(from);
      if (fwd && span === 1) {
        hx = b.x - BW / 2 - 1;
        hy = b.y;
        d = `M ${sx} ${a.y} L ${hx} ${hy}`;
        dx = 1;
        dy = 0;
      } else if (span === 0) {
        // a node that points at itself: a loop under the node
        const y0 = a.y + BH / 2;
        d = `M ${sx} ${y0} C ${sx + 24} ${y0 + 46}, ${sx - 40} ${y0 + 46}, ${sx - 8} ${y0 + 1}`;
        hx = sx - 8;
        hy = y0 + 1;
        dx = 0.3;
        dy = -1;
      } else {
        const up = fwd; // forward skips arc over the top, backward arrows run underneath
        const y0 = a.y + (up ? -BH / 2 : BH / 2);
        const reach = 40 + 14 * span;
        const cy = y0 + (up ? -reach : reach);
        hx = b.x;
        hy = b.y + (up ? -BH / 2 - 1 : BH / 2 + 1);
        d = `M ${sx} ${y0} Q ${(sx + hx) / 2} ${cy} ${hx} ${hy}`;
        dx = hx - (sx + hx) / 2;
        dy = hy - cy;
      }
    }
    return (
      <g key={`${from}>${to}`} data-testid="list-arrow" data-from={from} data-to={to} data-removed={faded ? 'true' : undefined}>
        <path d={d} className={cls} strokeWidth="2" strokeDasharray={faded ? '4 3' : undefined} strokeLinecap="round" />
        <polygon points={head(hx, hy, dx, dy)} className={headCls} />
      </g>
    );
  };

  return (
    <div className="overflow-x-auto pb-1">
      <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="max-w-none text-slate-700">
        {rows.map((_, ri) => (
          rowLabels[ri] && rows.length > 1 ? <text key={ri} x={4} y={TOP + ri * ROW_H - BH / 2 - 26} fontSize="12" fontWeight="600" fill="currentColor">{rowLabels[ri]}</text> : null
        ))}
        {values.map((_, id) => {
          const p = pos.get(id);
          const t = next[id];
          return p && t !== null && pos.has(t) ? arrow(id, t) : null;
        })}
        {values.map((v, id) => {
          const p = pos.get(id);
          if (!p) return null;
          const t = tone[id] ?? 'idle';
          const pointed = (labelsAt.get(id)?.length ?? 0) > 0;
          const st = FILL[t];
          const x = p.x - BW / 2;
          const y = p.y - BH / 2;
          const labels = labelsAt.get(id);
          return (
            <g key={id} data-testid="list-node" data-tone={t} data-pointed={pointed ? 'true' : undefined} data-value={v}>
              <rect x={x} y={y} width={BW} height={BH} rx="5" fill={st.fill} stroke={pointed && t === 'idle' ? 'var(--viz-primary)' : st.stroke} strokeWidth={pointed ? 3 : 2} strokeDasharray={st.dash} />
              <line x1={x + BW - 20} y1={y} x2={x + BW - 20} y2={y + BH} stroke={st.stroke} strokeWidth="1" />
              <text x={x + (BW - 20) / 2} y={p.y + 5} fontSize="14" fontWeight="600" textAnchor="middle" fill="var(--viz-ink)">{v}</text>
              {next[id] === null
                ? <text x={x + BW - 10} y={p.y + 5} fontSize="13" textAnchor="middle" fill="var(--viz-muted)">∅</text>
                : <circle cx={x + BW - 10} cy={p.y} r="3.5" fill="var(--viz-muted)" />}
              {labels && (
                <text x={p.x} y={y - 8} fontSize="11" fontWeight="600" textAnchor="middle" fill="currentColor">{labels.join(' / ')}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
