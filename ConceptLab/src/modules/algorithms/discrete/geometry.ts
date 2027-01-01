import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo, type Plot } from './common';
import { grid, ints } from './ai-ml';

/** Computational geometry on whole-number points: orientation, segments, area, hull, point in polygon, lines, triangles, convexity, Pick's theorem. */
export type Pt = [number, number];
const sg = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const cr = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const side = (a: Pt, b: Pt, c: Pt) => sg(cr(a, b, c));
const onSeg = (a: Pt, b: Pt, c: Pt) => Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);
export const show = (p: Pt) => `(${p[0]}, ${p[1]})`;
const tok = (p: Pt) => `${p[0]},${p[1]}`;
export const NAMES = 'ABCDEFGHIJ';
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export function points(text: string, label: string, min: number, max: number): Pt[] {
  const v = ints(text, label, min * 2, max * 2, -20, 20);
  if (v.length % 2) throw new Error(`${label}: give the numbers in pairs, x then y for each point`);
  const out: Pt[] = [];
  for (let i = 0; i < v.length; i += 2) out.push([v[i], v[i + 1]]);
  return out;
}
export const labelled = (ps: Pt[], tones: Record<number, CellTone> = {}) => ps.map((p, i) => ({ x: p[0], y: p[1], label: NAMES[i], tone: tones[i] }));
export const ptStrip = (title: string, ps: Pt[], tones: Record<number, CellTone> = {}) => strip(title, ps.map((p, i) => `${NAMES[i]} ${show(p)}`), tones);
const noSelfCross = (ps: Pt[]) => {
  if (new Set(ps.map(tok)).size !== ps.length) throw new Error('Points: two corners are the same point');
  void ps;
};

const SIDE = ['int side(P a, P b, P c) {', '    ll v = (b.first - a.first) * (c.second - a.second)', '         - (b.second - a.second) * (c.first - a.first);', '    return (v > 0) - (v < 0);', '}'];
const ONSEG = ['bool onSeg(P a, P b, P c) {', '    return min(a.first, b.first) <= c.first &&', '           c.first <= max(a.first, b.first) &&', '           min(a.second, b.second) <= c.second &&', '           c.second <= max(a.second, b.second);', '}'];
export const HEAD = ['typedef long long ll;', 'typedef pair<ll, ll> P;'];
const CR = ['ll cr(P a, P b, P c) {', '    return (b.first - a.first) * (c.second - a.second)', '         - (b.second - a.second) * (c.first - a.first);', '}'];

/* ---------------------------------------------------------- segments cross */

export const SEG_CODE = [...HEAD, ...SIDE, ...ONSEG,
  'bool intersect(P a, P b, P c, P d) {',
  '    int d1 = side(a, b, c), d2 = side(a, b, d);',
  '    int d3 = side(c, d, a), d4 = side(c, d, b);',
  '    if (d1 != d2 && d3 != d4) return true;',
  '    if (d1 == 0 && onSeg(a, b, c)) return true;',
  '    if (d2 == 0 && onSeg(a, b, d)) return true;',
  '    if (d3 == 0 && onSeg(c, d, a)) return true;',
  '    if (d4 == 0 && onSeg(c, d, b)) return true;',
  '    return false;',
  '}'];
function traceSeg(a: Pt, b: Pt, c: Pt, d: Pt): DTrace {
  const C = SEG_CODE;
  const L = { d12: at(C, 'int d1 = side(a, b, c)'), d34: at(C, 'int d3 = side(c, d, a)'), gen: at(C, 'if (d1 != d2 && d3 != d4)'), c1: at(C, 'if (d1 == 0'), c2: at(C, 'if (d2 == 0'), c3: at(C, 'if (d3 == 0'), c4: at(C, 'if (d4 == 0'), no: at(C, 'return false;') };
  const rec = new Rec();
  const all = [a, b, c, d];
  const plot = (hit: boolean | null): Plot => ({ title: 'The two segments', points: labelled(all), shapes: [{ kind: 'seg', pts: [a, b], tone: hit === null ? 'default' : hit ? 'done' : 'bad' }, { kind: 'seg', pts: [c, d], tone: hit === null ? 'active' : hit ? 'done' : 'bad' }] });
  const d1 = side(a, b, c), d2 = side(a, b, d), d3 = side(c, d, a), d4 = side(c, d, b);
  const name = (s: number) => (s > 0 ? 'left of' : s < 0 ? 'right of' : 'on the line through');
  rec.snap(L.d12, `Which side of AB are C and D?`, `The side test uses the cross product (B − A) × (P − A). For C: (${b[0] - a[0]})·(${c[1] - a[1]}) − (${b[1] - a[1]})·(${c[0] - a[0]}) = ${cr(a, b, c)}, so C is ${name(d1)} AB (positive = left, negative = right, 0 = on the line). For D the value is ${cr(a, b, d)}, so D is ${name(d2)} AB.`, { strips: [ptStrip('Points', all)], plot: plot(null), facts: [{ label: 'd1 (C vs AB)', value: String(d1) }, { label: 'd2 (D vs AB)', value: String(d2) }] });
  rec.snap(L.d34, `Which side of CD are A and B?`, `Same test the other way round: A gives ${cr(c, d, a)} (${name(d3)} CD) and B gives ${cr(c, d, b)} (${name(d4)} CD).`, { plot: plot(null), facts: [{ label: 'd1', value: String(d1) }, { label: 'd2', value: String(d2) }, { label: 'd3', value: String(d3) }, { label: 'd4', value: String(d4) }] });
  const facts = [{ label: 'd1', value: String(d1) }, { label: 'd2', value: String(d2) }, { label: 'd3', value: String(d3) }, { label: 'd4', value: String(d4) }];
  let ans: boolean | null = null; let why = '';
  if (d1 !== d2 && d3 !== d4) { ans = true; why = 'C and D are on different sides of AB, and A and B are on different sides of CD, so the segments cross.'; rec.snap(L.gen, 'They cross', why, { plot: plot(true), facts, end: true }); }
  else {
    rec.snap(L.gen, 'Not a clean crossing', `C and D are on the same side of AB (or A and B on the same side of CD), so the segments cannot cross in the ordinary way. Only one case is left: an endpoint lying on the other segment (including collinear overlap).`, { plot: plot(null), facts });
    const cases: [number, boolean, Pt, string, string][] = [[d1, d1 === 0 && onSeg(a, b, c), c, 'C', 'AB'], [d2, d2 === 0 && onSeg(a, b, d), d, 'D', 'AB'], [d3, d3 === 0 && onSeg(c, d, a), a, 'A', 'CD'], [d4, d4 === 0 && onSeg(c, d, b), b, 'B', 'CD']];
    const lines = [L.c1, L.c2, L.c3, L.c4];
    for (let i = 0; i < 4 && ans === null; i++) {
      const [dv, hit, , nm, sgm] = cases[i];
      if (dv !== 0) continue;
      if (hit) { ans = true; why = `${nm} is on the line of ${sgm} and inside the box of ${sgm}, so it lies on that segment: they touch.`; rec.snap(lines[i], `${nm} lies on segment ${sgm}`, why, { plot: plot(true), facts, end: true }); }
      else rec.snap(lines[i], `${nm} is on the line of ${sgm} but beyond its ends`, `The test value is 0, so ${nm} is on the infinite line, but it is outside the segment's bounding box, so it does not touch the segment.`, { plot: plot(null), facts });
    }
    if (ans === null) { ans = false; rec.snap(L.no, 'They do not intersect', 'No crossing and no endpoint on the other segment.', { plot: plot(false), facts, end: true }); }
  }
  return rec.done({ answer: ans ? 'The segments intersect' : 'The segments do not intersect', final: [ans ? '1' : '0', String(d1), String(d2), String(d3), String(d4)], output: [] });
}

/* -------------------------------------------------------------- shoelace */

export const AREA_CODE = [...HEAD,
  'll twiceArea(const vector<P>& p) {',
  '    ll s = 0;',
  '    int n = p.size();',
  '    for (int i = 0; i < n; i++) {',
  '        P a = p[i], b = p[(i + 1) % n];',
  '        s += a.first * b.second - b.first * a.second;',
  '    }',
  '    return s;',
  '}'];
function traceArea(p: Pt[]): DTrace {
  const C = AREA_CODE, n = p.length;
  const L = { add: at(C, 's += a.first'), ret: at(C, 'return s;') };
  noSelfCross(p);
  const rec = new Rec();
  const rows: string[][] = []; let s = 0;
  const tbl = (hot: number[] = []) => grid('Shoelace sum, edge by edge', ['Edge', 'a.x·b.y − b.x·a.y', 'Running sum'], rows, hot);
  const plot = (i: number): Plot => ({ title: 'The polygon', points: labelled(p, { [i]: 'active', [(i + 1) % n]: 'active' }), shapes: [{ kind: 'poly', pts: p, tone: 'default' }, { kind: 'seg', pts: [p[i], p[(i + 1) % n]], tone: 'active' }] });
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], t = a[0] * b[1] - b[0] * a[1]; s += t;
    rows.push([`${NAMES[i]}→${NAMES[(i + 1) % n]}`, `${a[0]}·${b[1]} − ${b[0]}·${a[1]} = ${t}`, String(s)]);
    rec.snap(L.add, `Edge ${NAMES[i]}→${NAMES[(i + 1) % n]} adds ${t}`, `The shoelace formula adds a.x·b.y − b.x·a.y for every edge, going once around the polygon. For ${show(a)} → ${show(b)}: ${a[0]}·${b[1]} − ${b[0]}·${a[1]} = ${t}. Running sum: ${s}.`, { strips: [ptStrip('Corners in order', p, { [i]: 'active', [(i + 1) % n]: 'active' })], plot: plot(i), table: tbl([rows.length - 1]) });
  }
  const area = Math.abs(s) / 2;
  const orient = s > 0 ? 'counter-clockwise' : s < 0 ? 'clockwise' : 'flat (zero area)';
  rec.snap(L.ret, `Area = |${s}| / 2 = ${area}`, `The sum is twice the signed area. Its sign tells the direction the corners were listed: ${s > 0 ? 'positive means counter-clockwise' : s < 0 ? 'negative means clockwise' : 'zero means the corners lie on one line'}. The area is ${Math.abs(s)} / 2 = ${area}. This works for any simple polygon (one whose edges do not cross), convex or not.`, { strips: [ptStrip('Corners in order', p)], plot: { title: 'The polygon', points: labelled(p), shapes: [{ kind: 'poly', pts: p, tone: 'done' }] }, table: tbl([rows.length - 1]), facts: [{ label: 'Area', value: String(area) }, { label: 'Direction', value: orient }], end: true });
  return rec.done({ answer: `Area ${area} (${orient})`, final: [String(s), area.toFixed(6), s > 0 ? 'ccw' : s < 0 ? 'cw' : 'flat'], output: [] });
}

/* ------------------------------------------------------------ convex hull */

export const HULL_CODE = [...HEAD, ...SIDE,
  'vector<P> hull(vector<P> p) {',
  '    sort(p.begin(), p.end());',
  '    p.erase(unique(p.begin(), p.end()), p.end());',
  '    int n = p.size(), k = 0;',
  '    if (n < 3) return p;',
  '    vector<P> h(2 * n);',
  '    for (int i = 0; i < n; i++) {',
  '        while (k >= 2 && side(h[k-2], h[k-1], p[i]) <= 0) k--;',
  '        h[k++] = p[i];',
  '    }',
  '    for (int i = n - 2, t = k + 1; i >= 0; i--) {',
  '        while (k >= t && side(h[k-2], h[k-1], p[i]) <= 0) k--;',
  '        h[k++] = p[i];',
  '    }',
  '    h.resize(k - 1);',
  '    return h;',
  '}'];
function traceHull(raw: Pt[]): DTrace {
  const C = HULL_CODE;
  const L = { sort: at(C, 'sort(p.begin()'), few: at(C, 'if (n < 3) return p;'), pop1: at(C, 'while (k >= 2'), push1: at(C, 'h[k++] = p[i];', 1), pop2: at(C, 'while (k >= t'), push2: at(C, 'h[k++] = p[i];', 2), fin: at(C, 'return h;') };
  const rec = new Rec();
  let p = raw.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  p = p.filter((q, i) => i === 0 || q[0] !== p[i - 1][0] || q[1] !== p[i - 1][1]);
  const n = p.length;
  const stripOf = (h: Pt[], tones: Record<number, CellTone> = {}) => strip('Hull so far (stack)', h.map(show), tones);
  const plotOf = (h: Pt[], closed = false, hot: Pt | null = null): Plot => ({ title: 'Points and the hull being built', points: p.map((q) => ({ x: q[0], y: q[1], tone: hot && hot[0] === q[0] && hot[1] === q[1] ? 'active' : h.some((z) => z[0] === q[0] && z[1] === q[1]) ? 'done' : 'default' })), shapes: h.length >= 2 ? [{ kind: closed ? 'poly' : 'seg', pts: h, tone: 'done' }] : [] });
  rec.snap(L.sort, `Sort the ${p.length} different points left to right`, `Andrew's monotone chain builds the convex hull (the smallest convex shape holding every point, like a rubber band around nails) in two sweeps over the points sorted by x, then y. Duplicates are removed first. Sorted: ${p.map(show).join(' ')}.`, { strips: [strip('Sorted points', p.map(show))], plot: plotOf([]) });
  if (n < 3) {
    rec.snap(L.few, 'Fewer than 3 different points', 'With 0 to 2 points there is nothing to wrap: the hull is the points themselves.', { strips: [strip('Hull', p.map(show))], plot: plotOf(p, false), end: true });
    return rec.done({ answer: `Hull: ${p.map(show).join(' ')}`, final: p.map(tok), output: [] });
  }
  const h: Pt[] = []; let k = 0;
  const sweep = (idx: number[], t: number, popLine: number, pushLine: number, phase: string) => {
    for (const i of idx) {
      while (k >= t && side(h[k - 2], h[k - 1], p[i]) <= 0) {
        const v = cr(h[k - 2], h[k - 1], p[i]);
        rec.snap(popLine, `${phase}: ${show(h[k - 1])} is not a left turn, remove it`, `Turning from ${show(h[k - 2])} to ${show(h[k - 1])} to ${show(p[i])} has cross product ${v}, which is ${v === 0 ? 'zero (a straight line, so the middle point is not a corner)' : 'negative (a right turn, so the middle point would make a dent)'}. The middle point is popped off the stack.`, { strips: [stripOf(h.slice(0, k), { [k - 1]: 'bad' })], plot: plotOf(h.slice(0, k), false, p[i]) });
        k--;
      }
      h[k++] = p[i];
      rec.snap(pushLine, `${phase}: add ${show(p[i])}`, k >= 3 ? `The last three points make a left turn, so ${show(p[i])} joins the stack.` : `${show(p[i])} joins the stack.`, { strips: [stripOf(h.slice(0, k), { [k - 1]: 'active' })], plot: plotOf(h.slice(0, k), false, p[i]) });
    }
  };
  sweep([...Array(n).keys()], 2, L.pop1, L.push1, 'Lower hull');
  sweep(Array.from({ length: n - 1 }, (_, j) => n - 2 - j), k + 1, L.pop2, L.push2, 'Upper hull');
  const hull = h.slice(0, k - 1);
  rec.snap(L.fin, `Hull has ${plural(hull.length, 'corner')}`, `The last point equals the first (the sweep came back round), so it is dropped. The hull, counter-clockwise from the lowest-left point: ${hull.map(show).join(' → ')}. Points inside the hull, or on its edges, are not corners.`, { strips: [stripOf(hull)], plot: plotOf(hull, true), end: true });
  return rec.done({ answer: `Hull corners: ${hull.map(show).join(' ')}`, final: hull.map(tok), output: [] });
}

/* ------------------------------------------------------- point in polygon */

export const PIP_CODE = [...HEAD, ...SIDE, ...ONSEG,
  'int locate(const vector<P>& p, P q) {',
  '    int n = p.size(), c = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        P a = p[i], b = p[(i + 1) % n];',
  '        if (side(a, b, q) == 0 && onSeg(a, b, q)) return 2;',
  '        bool up = (a.second > q.second) != (b.second > q.second);',
  '        int dir = b.second > a.second ? 1 : -1;',
  '        if (up && side(a, b, q) == dir) c ^= 1;',
  '    }',
  '    return c;',
  '}'];
function tracePip(p: Pt[], q: Pt): DTrace {
  const C = PIP_CODE, n = p.length;
  const L = { edge: at(C, 'P a = p[i], b = p[(i + 1) % n];'), bd: at(C, 'if (side(a, b, q) == 0'), cnt: at(C, 'if (up && side(a, b, q) == dir)'), ret: at(C, 'return c;') };
  noSelfCross(p);
  const rec = new Rec();
  const rows: string[][] = []; let c = 0;
  const tbl = (hot: number[] = []) => grid('A ray from the point going right', ['Edge', 'Crosses the ray level?', 'Crossing is to the right?', 'Crossings so far'], rows, hot);
  const plot = (i: number | null, tone: CellTone = 'default'): Plot => ({ title: 'Polygon and the point Q', points: [...labelled(p), { x: q[0], y: q[1], label: 'Q', tone: 'active' }], shapes: [{ kind: 'poly', pts: p, tone }, ...(i === null ? [] : [{ kind: 'seg' as const, pts: [p[i], p[(i + 1) % n]] as Pt[], tone: 'active' as CellTone }]), { kind: 'seg', pts: [q, [20, q[1]]], tone: 'dim' }] });
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    rec.snap(L.edge, `Look at edge ${NAMES[i]}→${NAMES[(i + 1) % n]}`, `Imagine a ray from Q = ${show(q)} going straight right. If it crosses an odd number of edges, Q is inside; an even number, outside. Edge ${show(a)} → ${show(b)} is checked next.`, { strips: [ptStrip('Corners in order', p, { [i]: 'active', [(i + 1) % n]: 'active' })], plot: plot(i), table: tbl() });
    if (side(a, b, q) === 0 && onSeg(a, b, q)) {
      rec.snap(L.bd, 'Q is on this edge', `The cross product is 0 (Q is on the line through the edge) and Q lies between the ends, so Q is on the boundary.`, { plot: plot(i, 'done'), table: tbl(), facts: [{ label: 'Result', value: 'on the boundary' }], end: true });
      return rec.done({ answer: `${show(q)} is on the boundary`, final: ['2'], output: [] });
    }
    const up = (a[1] > q[1]) !== (b[1] > q[1]), dir = b[1] > a[1] ? 1 : -1, sd = side(a, b, q);
    const hit = up && sd === dir; if (hit) c ^= 1;
    rows.push([`${NAMES[i]}→${NAMES[(i + 1) % n]}`, up ? 'yes' : 'no', up ? (hit ? 'yes' : 'no') : '-', String(rows.filter((r) => r[2] === 'yes').length + (hit ? 1 : 0))]);
    rec.snap(L.cnt, hit ? 'The ray crosses this edge: count it' : up ? 'Crosses the level, but to the left of Q: skip' : 'Edge does not reach the ray\'s level: skip', up ? `The edge goes ${dir > 0 ? 'up' : 'down'} across Q's height. Q is ${sd > 0 ? 'left of' : 'right of'} the edge's direction, so the crossing point is ${hit ? 'to the right of Q (on the ray)' : 'to the left of Q (behind the ray)'}.` : `Both ends of the edge are on the same side of Q's height (an end exactly at the same height counts as below), so the ray cannot hit it.`, { plot: plot(i), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(rows.filter((r) => r[2] === 'yes').length) }] });
  }
  const crossings = rows.filter((r) => r[2] === 'yes').length;
  rec.snap(L.ret, c ? `${crossings} crossings (odd): inside` : `${crossings} crossings (even): outside`, `${crossings} is ${c ? 'odd, so Q is inside' : 'even, so Q is outside'} the polygon. This also works for non-convex polygons, where a point can be in a dent.`, { plot: plot(null, c ? 'done' : 'bad'), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(crossings) }], end: true });
  return rec.done({ answer: `${show(q)} is ${c ? 'inside' : 'outside'}`, final: [String(c)], output: [] });
}

/* ------------------------------------------------------ line and distance */

export const LINE_CODE = [...HEAD,
  'void line(P a, P b, P q, ll& A, ll& B, ll& C, double& d) {',
  '    A = a.second - b.second;',
  '    B = b.first - a.first;',
  '    C = -(A * a.first + B * a.second);',
  '    d = fabs((double)(A * q.first + B * q.second + C))',
  '        / hypot(A, B);',
  '}'];
function traceLine(a: Pt, b: Pt, q: Pt): DTrace {
  const C = LINE_CODE;
  const L = { A: at(C, 'A = a.second - b.second;'), B: at(C, 'B = b.first - a.first;'), C: at(C, 'C = -(A * a.first'), d: at(C, 'd = fabs(') };
  if (a[0] === b[0] && a[1] === b[1]) throw new Error('Points: A and B are the same point, so there is no line');
  const rec = new Rec();
  const A = a[1] - b[1], B = b[0] - a[0], Cc = -(A * a[0] + B * a[1]);
  const num = A * q[0] + B * q[1] + Cc, den = Math.hypot(A, B), d = Math.abs(num) / den;
  const eq = (x: number, y: number, z: number) => `${x}x ${y < 0 ? '−' : '+'} ${Math.abs(y)}y ${z < 0 ? '−' : '+'} ${Math.abs(z)} = 0`;
  const plot = (tone: CellTone): Plot => ({ title: 'The line through A and B, and the point Q', points: [...labelled([a, b]), { x: q[0], y: q[1], label: 'Q', tone: 'active' }], shapes: [{ kind: 'line', pts: [a, b], tone }] });
  const st = [strip('Given', [`A ${show(a)}`, `B ${show(b)}`, `Q ${show(q)}`])];
  rec.snap(L.A, `A = y_A − y_B = ${A}`, `Every line can be written Ax + By + C = 0. Choosing A = y_A − y_B = ${a[1]} − ${b[1]} = ${A} makes the normal direction (A, B) perpendicular to AB.`, { strips: st, plot: plot('default'), facts: [{ label: 'A', value: String(A) }] });
  rec.snap(L.B, `B = x_B − x_A = ${B}`, `B = x_B − x_A = ${b[0]} − ${a[0]} = ${B}. Check: the direction of AB is (${b[0] - a[0]}, ${b[1] - a[1]}) and (A, B) = (${A}, ${B}) is perpendicular to it.`, { strips: st, plot: plot('default'), facts: [{ label: 'A', value: String(A) }, { label: 'B', value: String(B) }] });
  rec.snap(L.C, `C = ${Cc}`, `C is chosen so that A lies on the line: C = −(A·x_A + B·y_A) = −(${A}·${a[0]} + ${B}·${a[1]}) = ${Cc}. The line is ${eq(A, B, Cc)}. B satisfies it too.`, { strips: st, plot: plot('done'), facts: [{ label: 'Line', value: eq(A, B, Cc) }] });
  rec.snap(L.d, `Distance from Q to the line = ${d.toFixed(4)}`, `Put Q into the left side: ${A}·${q[0]} + ${B}·${q[1]} + ${Cc} = ${num}. Divide its size by the length of (A, B), √(${A * A + B * B}) = ${den.toFixed(4)}: ${Math.abs(num)} / ${den.toFixed(4)} = ${d.toFixed(4)}. ${num === 0 ? 'Zero means Q is exactly on the line.' : num > 0 ? 'The sign shows which side Q is on (positive side).' : 'The sign shows which side Q is on (negative side).'}`, { strips: st, plot: plot('done'), facts: [{ label: 'Line', value: eq(A, B, Cc) }, { label: 'Distance', value: d.toFixed(4) }], end: true });
  return rec.done({ answer: `${eq(A, B, Cc)}, distance ${d.toFixed(4)}`, final: [String(A), String(B), String(Cc), d.toFixed(6)], output: [] });
}

/* ---------------------------------------------------------------- triangle */

export const TRI_CODE = [...HEAD, ...CR,
  'string triangle(P a, P b, P c, ll& area2) {',
  '    auto d2 = [](P u, P v) {',
  '        ll dx = u.first - v.first, dy = u.second - v.second;',
  '        return dx * dx + dy * dy;',
  '    };',
  '    ll s[3] = {d2(a, b), d2(b, c), d2(c, a)};',
  '    sort(s, s + 3);',
  '    area2 = llabs(cr(a, b, c));',
  '    if (area2 == 0) return "degenerate";',
  '    string t = "acute";',
  '    if (s[0] + s[1] == s[2]) t = "right";',
  '    if (s[0] + s[1] < s[2]) t = "obtuse";',
  '    bool iso = s[0] == s[1] || s[1] == s[2];',
  '    return t + (iso ? "-isosceles" : "-scalene");',
  '}'];
function traceTriangle(a: Pt, b: Pt, c: Pt): DTrace {
  const C = TRI_CODE;
  const L = { sq: at(C, 'll s[3] = '), sort: at(C, 'sort(s, s + 3);'), area: at(C, 'area2 = llabs'), deg: at(C, 'if (area2 == 0)'), kind: at(C, 'if (s[0] + s[1] < s[2])'), ret: at(C, 'return t + (iso') };
  const rec = new Rec();
  const d2 = (u: Pt, v: Pt) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2;
  const raw = [d2(a, b), d2(b, c), d2(c, a)], s = raw.slice().sort((x, y) => x - y);
  const area2 = Math.abs(cr(a, b, c));
  const plot = (tone: CellTone): Plot => ({ title: 'The triangle', points: labelled([a, b, c]), shapes: [{ kind: 'poly', pts: [a, b, c], tone }] });
  rec.snap(L.sq, 'Squared side lengths', `Squared lengths avoid square roots and stay whole numbers: AB² = ${raw[0]}, BC² = ${raw[1]}, CA² = ${raw[2]}. For example AB² = (${a[0] - b[0]})² + (${a[1] - b[1]})² = ${raw[0]}.`, { strips: [ptStrip('Corners', [a, b, c]), strip('AB², BC², CA²', raw)], plot: plot('default') });
  rec.snap(L.sort, 'Sort them', `Smallest to largest: ${s.join(', ')}. The largest one belongs to the longest side.`, { strips: [strip('Sorted squared sides', s, { 2: 'active' })], plot: plot('default') });
  rec.snap(L.area, `Twice the area = ${area2}`, `Twice the area is the size of the cross product (B − A) × (C − A) = ${cr(a, b, c)}, so the area is ${area2} / 2 = ${area2 / 2}.`, { strips: [strip('Sorted squared sides', s)], plot: plot('default'), facts: [{ label: 'Area', value: String(area2 / 2) }] });
  if (area2 === 0) {
    rec.snap(L.deg, 'Degenerate: the three points are in a line', 'The area is 0, so the points do not form a triangle.', { plot: plot('bad'), facts: [{ label: 'Area', value: '0' }], end: true });
    return rec.done({ answer: 'Degenerate: the points lie on one line', final: ['degenerate', '0', ...s.map(String)], output: [] });
  }
  const t = s[0] + s[1] === s[2] ? 'right' : s[0] + s[1] < s[2] ? 'obtuse' : 'acute';
  rec.snap(L.kind, `${t[0].toUpperCase() + t.slice(1)} triangle`, `Compare the two smaller squared sides with the largest (Pythagoras): ${s[0]} + ${s[1]} = ${s[0] + s[1]} ${s[0] + s[1] === s[2] ? '=' : s[0] + s[1] < s[2] ? '<' : '>'} ${s[2]}. Equal means a right angle, smaller means an obtuse angle, larger means all angles are acute.`, { strips: [strip('Sorted squared sides', s)], plot: plot('active'), facts: [{ label: 'Angles', value: t }] });
  const iso = s[0] === s[1] || s[1] === s[2];
  rec.snap(L.ret, `${t}, ${iso ? 'isosceles' : 'scalene'}`, `${iso ? 'Two sides have the same length, so it is isosceles.' : 'All three sides differ, so it is scalene.'} (Equilateral triangles cannot have all corners on whole-number points.)`, { strips: [strip('Sorted squared sides', s)], plot: plot('done'), facts: [{ label: 'Kind', value: `${t}, ${iso ? 'isosceles' : 'scalene'}` }, { label: 'Area', value: String(area2 / 2) }], end: true });
  return rec.done({ answer: `${t[0].toUpperCase() + t.slice(1)}, ${iso ? 'isosceles' : 'scalene'}, area ${area2 / 2}`, final: [`${t}-${iso ? 'isosceles' : 'scalene'}`, String(area2), ...s.map(String)], output: [] });
}

/* --------------------------------------------------------- convex polygon */

export const CONVEX_CODE = [...HEAD, ...SIDE,
  'bool convex(const vector<P>& p) {',
  '    int n = p.size(), pos = 0, neg = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        int s = side(p[i], p[(i + 1) % n], p[(i + 2) % n]);',
  '        if (s > 0) pos++;',
  '        if (s < 0) neg++;',
  '    }',
  '    return pos == 0 || neg == 0;',
  '}'];
function traceConvex(p: Pt[]): DTrace {
  const C = CONVEX_CODE, n = p.length;
  const L = { turn: at(C, 'int s = side(p[i]'), ret: at(C, 'return pos == 0') };
  noSelfCross(p);
  const rec = new Rec();
  const rows: string[][] = []; let pos = 0, neg = 0;
  const tbl = (hot: number[] = []) => grid('Turn at each corner', ['Corner', 'Cross product', 'Turn'], rows, hot);
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n], v = cr(a, b, c), s = sg(v);
    if (s > 0) pos++; if (s < 0) neg++;
    rows.push([`${NAMES[(i + 1) % n]} ${show(b)}`, String(v), s > 0 ? 'left' : s < 0 ? 'right' : 'straight']);
    rec.snap(L.turn, `At ${NAMES[(i + 1) % n]}: turn ${s > 0 ? 'left' : s < 0 ? 'right' : 'straight'}`, `Walking ${show(a)} → ${show(b)} → ${show(c)}, the cross product is ${v}, so the walker turns ${s > 0 ? 'left' : s < 0 ? 'right' : 'not at all'}. Left turns so far: ${pos}, right turns: ${neg}.`, { strips: [ptStrip('Corners in order', p, { [(i + 1) % n]: 'active' })], plot: { title: 'The polygon', points: labelled(p, { [(i + 1) % n]: 'active' }), shapes: [{ kind: 'poly', pts: p, tone: 'default' }] }, table: tbl([rows.length - 1]), facts: [{ label: 'Left turns', value: String(pos) }, { label: 'Right turns', value: String(neg) }] });
  }
  const ok = pos === 0 || neg === 0;
  rec.snap(L.ret, ok ? 'Convex: every turn goes the same way' : 'Not convex: it turns both ways', ok ? 'A walker going round the polygon always turns the same way, so there are no dents. (Straight "turns" do not count.)' : `There are ${pos} left and ${neg} right turns. A corner turning the other way is a dent, so the polygon is not convex. This test assumes the edges do not cross each other.`, { plot: { title: 'The polygon', points: labelled(p), shapes: [{ kind: 'poly', pts: p, tone: ok ? 'done' : 'bad' }] }, table: tbl([rows.length - 1]), facts: [{ label: 'Left turns', value: String(pos) }, { label: 'Right turns', value: String(neg) }], end: true });
  return rec.done({ answer: ok ? 'The polygon is convex' : 'The polygon is not convex', final: [ok ? '1' : '0'], output: [] });
}

/* ------------------------------------------------------------ Pick's theorem */

export const PICK_CODE = [...HEAD,
  'll gcdll(ll a, ll b) { return b ? gcdll(b, a % b) : a; }',
  'void pick(const vector<P>& p, ll& a2, ll& b, ll& in) {',
  '    int n = p.size();',
  '    a2 = 0; b = 0;',
  '    for (int i = 0; i < n; i++) {',
  '        P u = p[i], v = p[(i + 1) % n];',
  '        a2 += u.first * v.second - v.first * u.second;',
  '        b += gcdll(llabs(u.first - v.first),',
  '                   llabs(u.second - v.second));',
  '    }',
  '    a2 = llabs(a2);',
  '    in = (a2 - b + 2) / 2;',
  '}'];
function tracePick(p: Pt[]): DTrace {
  const C = PICK_CODE, n = p.length;
  const L = { edge: at(C, 'a2 += u.first'), bd: at(C, 'b += gcdll('), abs: at(C, 'a2 = llabs(a2);'), in: at(C, 'in = (a2 - b + 2) / 2;') };
  noSelfCross(p);
  const rec = new Rec();
  const rows: string[][] = []; let a2 = 0, b = 0;
  const tbl = (hot: number[] = []) => grid('Edge by edge', ['Edge', 'Shoelace term', 'Lattice points on the edge (not counting its start)'], rows, hot);
  for (let i = 0; i < n; i++) {
    const u = p[i], v = p[(i + 1) % n], t = u[0] * v[1] - v[0] * u[1], g = gcd(Math.abs(u[0] - v[0]), Math.abs(u[1] - v[1]));
    a2 += t; b += g;
    rows.push([`${NAMES[i]}→${NAMES[(i + 1) % n]}`, String(t), `gcd(${Math.abs(u[0] - v[0])}, ${Math.abs(u[1] - v[1])}) = ${g}`]);
    rec.snap(L.edge, `Edge ${NAMES[i]}→${NAMES[(i + 1) % n]}: term ${t}`, `Shoelace term ${u[0]}·${v[1]} − ${v[0]}·${u[1]} = ${t}; running twice-area ${a2}.`, { strips: [ptStrip('Corners in order', p, { [i]: 'active', [(i + 1) % n]: 'active' })], plot: { title: 'The polygon', points: labelled(p, { [i]: 'active', [(i + 1) % n]: 'active' }), shapes: [{ kind: 'poly', pts: p, tone: 'default' }] }, table: tbl([rows.length - 1]) });
    rec.snap(L.bd, `Edge ${NAMES[i]}→${NAMES[(i + 1) % n]} has ${g} lattice step${g === 1 ? '' : 's'}`, `An edge with changes (${Math.abs(u[0] - v[0])}, ${Math.abs(u[1] - v[1])}) passes through gcd = ${g} whole-number points counting its far end but not its start (the start is counted by the previous edge). Boundary points so far: ${b}.`, { table: tbl([rows.length - 1]), facts: [{ label: 'Boundary points', value: String(b) }] });
  }
  a2 = Math.abs(a2);
  if (a2 === 0) throw new Error('Points: they lie on one line, so there is no polygon');
  rec.snap(L.abs, `Area = ${a2} / 2 = ${a2 / 2}`, `Take the absolute value of the shoelace sum: twice the area is ${a2}, so the area A is ${a2 / 2}.`, { table: tbl(), facts: [{ label: 'Area A', value: String(a2 / 2) }, { label: 'Boundary B', value: String(b) }] });
  const inn = (a2 - b + 2) / 2;
  rec.snap(L.in, `Interior points I = ${inn}`, `Pick's theorem says A = I + B/2 − 1, where I counts whole-number points strictly inside and B those on the boundary. So I = A − B/2 + 1 = ${a2 / 2} − ${b / 2} + 1 = ${inn}. In total the polygon has ${inn + b} whole-number points. It works for any polygon whose corners are whole-number points and whose edges do not cross.`, { plot: { title: 'The polygon', points: labelled(p), shapes: [{ kind: 'poly', pts: p, tone: 'done' }] }, table: tbl(), facts: [{ label: 'Area A', value: String(a2 / 2) }, { label: 'Boundary B', value: String(b) }, { label: 'Interior I', value: String(inn) }], end: true });
  return rec.done({ answer: `Area ${a2 / 2}, ${b} boundary and ${inn} interior points`, final: [String(a2), String(b), String(inn)], output: [] });
}

/* ------------------------------------------------------------ registry */

const poly = (t: string) => points(t, 'Corners', 3, 8);
const seven = 'A polygon of 3 to 8 corners, in order: x y x y …';

export const GEO_METHODS: MethodInfo[] = [
  { id: 'segments', name: 'Do two segments cross?', code: SEG_CODE, time: 'O(1)', fields: [{ label: 'Segment AB (x y x y)', hint: 'four whole numbers from -20 to 20' }, { label: 'Segment CD (x y x y)', hint: 'four whole numbers' }],
    examples: [{ label: 'An X shape', values: ['0 0 4 4', '0 4 4 0'] }, { label: 'Miss', values: ['0 0 2 2', '3 0 5 2'] }, { label: 'Touch at an end', values: ['0 0 4 0', '2 0 2 3'] }, { label: 'Collinear overlap', values: ['0 0 4 0', '2 0 6 0'] }, { label: 'Collinear apart', values: ['0 0 1 0', '3 0 5 0'] }],
    summary: 'Test whether two line segments touch, using only whole-number cross products.', rule: 'side(P, Q, R) is the sign of (Q − P) × (R − P). Segments cross if C, D are on different sides of AB and A, B on different sides of CD; otherwise check endpoints lying on the other segment.', shortcut: 'Only the signs matter, so no division and no rounding.', mistake: 'Forgetting the collinear case: two segments on one line can overlap with every cross product equal to 0.',
    run: (v) => { const a = points(v[0], 'Segment AB', 2, 2), c = points(v[1], 'Segment CD', 2, 2); return traceSeg(a[0], a[1], c[0], c[1]); } },
  { id: 'area', name: 'Polygon area (shoelace)', code: AREA_CODE, time: 'O(n)', fields: [{ label: 'Corners (x y x y …)', hint: seven }],
    examples: [{ label: 'Rectangle', values: ['0 0 4 0 4 3 0 3'] }, { label: 'Triangle', values: ['0 0 6 0 3 4'] }, { label: 'Clockwise order', values: ['0 0 0 5 5 5 5 0'] }, { label: 'L shape', values: ['0 0 4 0 4 2 2 2 2 4 0 4'] }],
    summary: 'Area of a polygon from its corner coordinates, by adding one term per edge.', rule: 'Twice the signed area = Σ (x_i·y_{i+1} − x_{i+1}·y_i), going once round. Positive means counter-clockwise.', shortcut: 'The sum is a whole number, so twice the area is exact; only the last step halves it.', mistake: 'Listing the corners in a crossing order (like a bow-tie): the formula then adds up signed pieces instead of the real area.',
    run: (v) => traceArea(poly(v[0])) },
  { id: 'hull', name: 'Convex hull', code: HULL_CODE, time: 'O(n log n)', fields: [{ label: 'Points (x y x y …)', hint: '3 to 10 points, whole numbers from -20 to 20' }],
    examples: [{ label: 'Square with a centre', values: ['0 0 4 0 4 4 0 4 2 2'] }, { label: 'Scattered', values: ['0 3 2 2 1 1 2 0 4 4 3 1 1 4'] }, { label: 'All on a line', values: ['0 0 1 1 2 2 3 3'] }, { label: 'Points on an edge', values: ['0 0 2 0 4 0 4 4 0 4'] }],
    summary: 'The smallest convex shape that holds every point, like a rubber band round nails.', rule: 'Sort the points, then sweep left to right building the lower hull and right to left for the upper hull; whenever the last three points do not turn left, remove the middle one.', shortcut: 'Sorting dominates, so it takes O(n log n) however many points end up on the hull.', mistake: 'Keeping points that are exactly on a hull edge; with "≤ 0" they are correctly dropped as non-corners.',
    run: (v) => { const ps = points(v[0], 'Points', 3, 10); return traceHull(ps); } },
  { id: 'pip', name: 'Point in a polygon', code: PIP_CODE, time: 'O(n)', fields: [{ label: 'Corners (x y x y …)', hint: seven }, { label: 'Point Q (x y)', hint: 'two whole numbers' }],
    examples: [{ label: 'Inside a square', values: ['0 0 4 0 4 4 0 4', '2 2'] }, { label: 'Outside', values: ['0 0 4 0 4 4 0 4', '6 2'] }, { label: 'On an edge', values: ['0 0 4 0 4 4 0 4', '4 2'] }, { label: 'In the dent of an L', values: ['0 0 4 0 4 2 2 2 2 4 0 4', '3 3'] }],
    summary: 'Decide whether a point is inside, outside or on the border of a polygon by counting crossings of a ray.', rule: 'Shoot a ray to the right from Q and count the edges it crosses: odd means inside. Check first whether Q is exactly on an edge.', shortcut: 'Works for non-convex polygons too, unlike the "same side of every edge" test.', mistake: 'Counting an edge when the ray passes exactly through a corner twice; counting an end at the same height as "below" avoids that.',
    run: (v) => traceP(v) },
  { id: 'line', name: 'Line through two points and distance', code: LINE_CODE, time: 'O(1)', fields: [{ label: 'Point A (x y)', hint: 'two whole numbers' }, { label: 'Point B (x y)', hint: 'a different point' }, { label: 'Point Q (x y)', hint: 'the point to measure from' }],
    examples: [{ label: 'Slanted line', values: ['0 0', '4 3', '4 0'] }, { label: 'Point on the line', values: ['1 1', '3 5', '2 3'] }, { label: 'Horizontal line', values: ['-2 3', '5 3', '1 -1'] }, { label: 'Vertical line', values: ['2 -3', '2 4', '-1 0'] }],
    summary: 'Write the line through A and B as Ax + By + C = 0, then find how far Q is from it.', rule: 'A = y_A − y_B, B = x_B − x_A, C = −(A·x_A + B·y_A). Distance = |A·x_Q + B·y_Q + C| / √(A² + B²).', shortcut: 'The numerator is a whole number; only the last step needs a square root.', mistake: 'Using y = mx + b, which breaks for vertical lines; Ax + By + C = 0 handles every line.',
    run: (v) => { const a = points(v[0], 'Point A', 1, 1)[0], b = points(v[1], 'Point B', 1, 1)[0], q = points(v[2], 'Point Q', 1, 1)[0]; return traceLine(a, b, q); } },
  { id: 'triangle', name: 'Triangle: kind and area', code: TRI_CODE, time: 'O(1)', fields: [{ label: 'Corner A (x y)', hint: 'two whole numbers' }, { label: 'Corner B (x y)', hint: 'two whole numbers' }, { label: 'Corner C (x y)', hint: 'two whole numbers' }],
    examples: [{ label: 'Right triangle', values: ['0 0', '4 0', '0 3'] }, { label: 'Acute isosceles', values: ['0 0', '4 0', '2 3'] }, { label: 'Obtuse', values: ['0 0', '6 0', '1 1'] }, { label: 'On one line', values: ['0 0', '2 2', '5 5'] }],
    summary: 'Classify a triangle as acute, right or obtuse and isosceles or scalene, and find its area.', rule: 'Compare squared sides: the two smaller ones added to the largest give right (=), obtuse (<) or acute (>). Twice the area = |cross product|.', shortcut: 'Squared lengths are whole numbers, so the right-angle test is exact.', mistake: 'Comparing rounded square roots; for the right-angle test they can disagree by a hair.',
    run: (v) => { const a = points(v[0], 'Corner A', 1, 1)[0], b = points(v[1], 'Corner B', 1, 1)[0], c = points(v[2], 'Corner C', 1, 1)[0]; return traceTriangle(a, b, c); } },
  { id: 'convex', name: 'Is the polygon convex?', code: CONVEX_CODE, time: 'O(n)', fields: [{ label: 'Corners (x y x y …)', hint: seven }],
    examples: [{ label: 'Convex pentagon', values: ['0 0 4 0 5 3 2 5 -1 3'] }, { label: 'Square', values: ['0 0 4 0 4 4 0 4'] }, { label: 'L shape (dent)', values: ['0 0 4 0 4 2 2 2 2 4 0 4'] }, { label: 'Arrowhead', values: ['0 0 4 2 0 4 1 2'] }],
    summary: 'Walk round the polygon and check that every turn goes the same way.', rule: 'Cross product of each pair of consecutive edges: all positive (or all negative, or zero) means convex.', shortcut: 'One pass, no need to look at area or angles.', mistake: 'Using it on a polygon whose edges cross (a star): every turn can go the same way there without the shape being convex.',
    run: (v) => traceConvex(poly(v[0])) },
  { id: 'pick', name: "Pick's theorem: counting whole-number points", code: PICK_CODE, time: 'O(n log C)', fields: [{ label: 'Corners (x y x y …)', hint: seven }],
    examples: [{ label: 'Rectangle', values: ['0 0 4 0 4 3 0 3'] }, { label: 'Triangle', values: ['0 0 4 0 0 3'] }, { label: 'Slanted triangle', values: ['0 0 5 2 2 5'] }, { label: 'L shape', values: ['0 0 4 0 4 2 2 2 2 4 0 4'] }],
    summary: 'Count the whole-number points strictly inside a polygon from its area and its border.', rule: "Pick: A = I + B/2 − 1. Border points B = Σ gcd(|Δx|, |Δy|) over the edges; then I = A − B/2 + 1.", shortcut: 'No need to list any points: the area and the gcds give the count.', mistake: 'Forgetting that the border includes the corners; the gcd of each edge already counts them once.',
    run: (v) => tracePick(poly(v[0])) },
];
function traceP(v: readonly string[]): DTrace { const ps = poly(v[0]); const q = points(v[1], 'Point Q', 1, 1)[0]; return tracePip(ps, q); }
