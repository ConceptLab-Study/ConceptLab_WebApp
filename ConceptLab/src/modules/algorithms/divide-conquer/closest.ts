import type { ExecutionTrace } from '../../../engine/execution/types';
import { plural } from '../../../utils/format';
import { Rec, type ClosestPlot, type DcResult, type DcState, type Pt } from './core';

/** Closest pair of points by divide and conquer: split at the median x, solve both halves, then check a thin strip. */
export const CLOSEST_LIMITS = { min: 2, max: 40, coord: 100000 } as const;

export const CLOSEST_CODE: readonly string[] = [
  'struct Pt { double x, y; int id; };',
  'struct Best { double d; Pt p, q; };',
  '',
  'Best bruteForce(const vector<Pt>& px) {',
  '    Best best{1e18, {}, {}};',
  '    int n = px.size();',
  '    for (int i = 0; i < n; i++)',
  '        for (int j = i + 1; j < n; j++) {',
  '            double d = hypot(px[i].x - px[j].x,',
  '                             px[i].y - px[j].y);',
  '            if (d < best.d) best = {d, px[i], px[j]};',
  '        }',
  '    return best;',
  '}',
  '',
  '// px: sorted by x, py: the same points sorted by y',
  'Best closest(const vector<Pt>& px, const vector<Pt>& py) {',
  '    int n = px.size();',
  '    if (n <= 3) return bruteForce(px);',
  '    int mid = n / 2;',
  '    double midX = px[mid].x;',
  '    set<int> leftIds;',
  '    for (int i = 0; i < mid; i++) leftIds.insert(px[i].id);',
  '    vector<Pt> leftY, rightY;',
  '    for (const Pt& p : py)',
  '        (leftIds.count(p.id) ? leftY : rightY).push_back(p);',
  '    vector<Pt> pxL(px.begin(), px.begin() + mid);',
  '    vector<Pt> pxR(px.begin() + mid, px.end());',
  '    Best a = closest(pxL, leftY), b = closest(pxR, rightY);',
  '    Best best = a.d <= b.d ? a : b;',
  '    double d = best.d;',
  '    vector<Pt> strip;',
  '    for (const Pt& p : py)',
  '        if (fabs(p.x - midX) < d) strip.push_back(p);',
  '    int m = strip.size();',
  '    for (int i = 0; i < m; i++) {',
  '        for (int j = i + 1; j < m; j++) {',
  '            if (strip[j].y - strip[i].y >= d) break;',
  '            double dist = hypot(strip[i].x - strip[j].x,',
  '                                strip[i].y - strip[j].y);',
  '            if (dist < d) {',
  '                d = dist;',
  '                best = {dist, strip[i], strip[j]};',
  '            }',
  '        }',
  '    }',
  '    return best;',
  '}',
];

const lineOf = (text: string): number => {
  const i = CLOSEST_CODE.findIndex((l) => l.includes(text));
  if (i < 0) throw new Error(`line "${text}" not found`);
  return i + 1;
};
export const CLOSEST_LINES = {
  brute: lineOf('if (n <= 3) return bruteForce(px);'),
  split: lineOf('double midX = px[mid].x;'),
  scan: lineOf('if (dist < d) {'),
  done: CLOSEST_CODE.lastIndexOf('    return best;') + 1,
} as const;

type IP = readonly [number, number, number];
/** Four decimals at most, without trailing zeros. */
const fmt = (v: number) => String(Math.round(v * 1e4) / 1e4);
const d2 = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const xy = (p: IP): Pt => [p[0], p[1]];
const show = (p: Pt) => `(${fmt(p[0])}, ${fmt(p[1])})`;

/** Numbers separated by spaces, commas or new lines, two per point. A leading count (as in a data file) is allowed. */
export function parsePoints(text: string): Pt[] {
  let nums = text.split(/[\s,;()]+/).filter(Boolean).map((t) => { const v = Number(t); if (!Number.isFinite(v)) throw new Error(`"${t}" is not a number`); return v; });
  if (nums.length % 2 === 1 && Number.isInteger(nums[0]) && nums[0] === (nums.length - 1) / 2) nums = nums.slice(1);
  if (nums.length % 2 === 1) throw new Error('Every point needs two numbers, x and y. One number is left over.');
  const pts: Pt[] = [];
  for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  return pts;
}
export const pointsToText = (pts: readonly Pt[]) => pts.map((p) => `${p[0]} ${p[1]}`).join('\n');

/** The same three kinds of data sets as the project's generator: uniform, clustered and nearly on a line. Seeded, so repeatable. */
export function generatePoints(kind: 'uniform' | 'clustered' | 'collinear', n: number, seed: number): Pt[] {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (m: number, sd: number) => m + sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const out: Pt[] = [];
  const centres = [0, 1, 2].map(() => [20 + rnd() * 60, 20 + rnd() * 60] as const);
  for (let i = 0; i < n; i++) {
    if (kind === 'uniform') out.push([r1(rnd() * 100), r1(rnd() * 100)]);
    else if (kind === 'clustered') { const c = centres[Math.floor(rnd() * centres.length)]; out.push([r1(gauss(c[0], 4)), r1(gauss(c[1], 4))]); }
    else { const x = rnd() * 100; out.push([r1(x), r1(0.5 * x + 10 + gauss(0, 0.5))]); }
  }
  return out;
}

export function bruteClosest(pts: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) best = Math.min(best, d2(pts[i], pts[j]));
  return best;
}

export function traceClosest(points: readonly Pt[]): ExecutionTrace<DcState, DcResult> {
  const n0 = points.length;
  if (n0 < CLOSEST_LIMITS.min) throw new RangeError('Enter at least two points');
  if (n0 > CLOSEST_LIMITS.max) throw new RangeError(`At most ${CLOSEST_LIMITS.max} points`);
  points.forEach((p) => { if (Math.abs(p[0]) > CLOSEST_LIMITS.coord || Math.abs(p[1]) > CLOSEST_LIMITS.coord) throw new RangeError(`Each coordinate must be between -${CLOSEST_LIMITS.coord} and ${CLOSEST_LIMITS.coord}`); });
  const L = CLOSEST_LINES;
  const r = new Rec([]);
  const indexed: IP[] = points.map((p, i) => [p[0], p[1], i]);
  const px = [...indexed].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const py = [...indexed].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const all = points.map((p) => [p[0], p[1]] as Pt);
  const plot = (p: Partial<ClosestPlot>): ClosestPlot => ({ pts: all, lo: 0, hi: 0, midX: null, stripHalf: null, strip: [], pair: null, ...p });

  const rec = (px: IP[], py: IP[]): [number, IP, IP] => {
    const n = px.length;
    const lo = px[0][0]; const hi = px[n - 1][0];
    r.enter(`${n} points`);
    if (n <= 3) {
      let best: [number, IP, IP] = [Infinity, px[0], px[1]];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = d2(xy(px[i]), xy(px[j])); if (d < best[0]) best = [d, px[i], px[j]]; }
      r.leave(fmt(best[0]));
      r.snap(L.brute, `${plural(n, 'point')}: compare every pair`, `Only ${plural(n, 'point')} are left, too few to split, so every pair is simply compared (${n * (n - 1) / 2} ${n * (n - 1) / 2 === 1 ? 'pair' : 'pairs'}). The closest here is ${show(xy(best[1]))} and ${show(xy(best[2]))}, distance ${fmt(best[0])}.`, null, null, 'running',
        { plot: plot({ lo, hi, pair: [xy(best[1]), xy(best[2])] }) });
      return best;
    }
    const mid = Math.floor(n / 2);
    const midX = px[mid][0];
    r.snap(L.split, `Divide ${n} points at x = ${fmt(midX)}`, `This part has ${n} points (the blue band). Split at the median x = ${fmt(midX)} (dashed line): ${mid} points go left and ${n - mid} go right. Each half is solved first; the answers are combined afterwards.`, null, null, 'running', { plot: plot({ lo, hi, midX }) });
    const leftIds = new Set(px.slice(0, mid).map((p) => p[2]));
    const a = rec(px.slice(0, mid), py.filter((p) => leftIds.has(p[2])));
    const b = rec(px.slice(mid), py.filter((p) => !leftIds.has(p[2])));
    let best = a[0] <= b[0] ? a : b;
    const dHalves = best[0];
    let d = dHalves;
    const strip = py.filter((p) => Math.abs(p[0] - midX) < dHalves);
    let compared = 0;
    for (let i = 0; i < strip.length; i++) {
      for (let j = i + 1; j < strip.length && strip[j][1] - strip[i][1] < d; j++) {
        compared++;
        const dist = d2(xy(strip[i]), xy(strip[j]));
        if (dist < d) { d = dist; best = [dist, strip[i], strip[j]]; }
      }
    }
    r.leave(fmt(d));
    const k = strip.length;
    r.snap(L.scan, `Combine ${n} points: d = ${fmt(d)}`,
      `The best distance inside the two halves is d = ${fmt(dHalves)}. A closer pair that crosses the line must have both points within d of it, so only the orange strip (${plural(k, 'point')}) needs checking. Each strip point is compared only with the next points whose y differs by less than d (${plural(compared, 'comparison')}). ` +
      (d < dHalves ? `A closer crossing pair was found: d = ${fmt(d)}.` : 'No crossing pair is closer, so d stays the same.') + ` The best pair so far here is drawn in red.`, null, null, 'running',
      { plot: plot({ lo, hi, midX, stripHalf: dHalves, strip: strip.map(xy), pair: [xy(best[1]), xy(best[2])] }) });
    return best;
  };

  const [d, p, q] = rec(px, py);
  const check = Math.abs(d - bruteClosest(points)) < 1e-9;
  r.snap(CLOSEST_LINES.done, `Closest pair: distance ${fmt(d)}`,
    `The closest of all ${n0} points are ${show(xy(p))} and ${show(xy(q))}, distance ${fmt(d)}. Each level of the tree does O(n) work (T(n) = 2T(n/2) + O(n)), so the whole run is O(n log n), instead of comparing all ${n0 * (n0 - 1) / 2} pairs.`,
    null, null, 'done', { plot: plot({ lo: px[0][0], hi: px[px.length - 1][0], pair: [xy(p), xy(q)] }) });
  return { steps: r.steps, result: { value: d, calls: r.calls, depth: r.maxDepth, check, shown: `Closest pair ${show(xy(p))} and ${show(xy(q))}, distance ${fmt(d)}` } };
}
