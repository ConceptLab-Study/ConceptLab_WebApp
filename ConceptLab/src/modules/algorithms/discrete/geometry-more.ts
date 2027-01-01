import { Rec, at, plural, strip, type CellTone, type DTrace, type MethodInfo, type Plot } from './common';
import { grid, ints } from './ai-ml';
import { HEAD, NAMES, labelled, points, ptStrip, show, type Pt } from './geometry';

/** More geometry: closest and farthest pair, circle through three points, two circles, centroid, and a line sweep. */
const f4 = (x: number) => { const s = x.toFixed(4); return s === '-0.0000' ? '0.0000' : s; };
const f6 = (x: number) => { const s = x.toFixed(6); return s === '-0.000000' ? '0.000000' : s; };
const d2 = (a: Pt, b: Pt) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/* ------------------------------------------------- closest / farthest pair */

const pairCode = (far: boolean) => [...HEAD,
  far ? 'll farthest(const vector<P>& p, int& bi, int& bj) {' : 'll closest(const vector<P>& p, int& bi, int& bj) {',
  far ? '    ll best = -1;' : '    ll best = LLONG_MAX;',
  '    int n = p.size();',
  '    for (int i = 0; i < n; i++)',
  '        for (int j = i + 1; j < n; j++) {',
  '            ll dx = p[i].first - p[j].first;',
  '            ll dy = p[i].second - p[j].second;',
  '            ll d = dx * dx + dy * dy;',
  far ? '            if (d > best) { best = d; bi = i; bj = j; }' : '            if (d < best) { best = d; bi = i; bj = j; }',
  '        }',
  '    return best;',
  '}'];
export const CLOSE_CODE = pairCode(false);
export const FAR_CODE = pairCode(true);
function tracePair(p: Pt[], far: boolean): DTrace {
  const C = far ? FAR_CODE : CLOSE_CODE, n = p.length;
  if (new Set(p.map(String)).size !== n) throw new Error('Points: two points are the same');
  const L = { d: at(C, 'll d = dx * dx'), better: at(C, far ? 'if (d > best)' : 'if (d < best)'), ret: at(C, 'return best;') };
  const rec = new Rec();
  const rows: string[][] = []; let best = far ? -1 : Infinity, bi = 0, bj = 1;
  const word = far ? 'farthest' : 'closest';
  const tbl = (hot: number[] = []) => grid('Every pair, squared distance', ['Pair', 'dx² + dy²', 'Best so far'], rows, hot);
  const plot = (i: number, j: number, tone: CellTone): Plot => ({ title: 'The points and the pair being tried', points: labelled(p, { [i]: 'active', [j]: 'active' }), shapes: [{ kind: 'seg', pts: [p[i], p[j]], tone }, ...(best !== Infinity && best >= 0 && (bi !== i || bj !== j) ? [{ kind: 'seg' as const, pts: [p[bi], p[bj]] as Pt[], tone: 'done' as CellTone }] : [])] });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = d2(p[i], p[j]); const better = far ? d > best : d < best;
    rows.push([`${NAMES[i]}${NAMES[j]}`, `${(p[i][0] - p[j][0]) ** 2} + ${(p[i][1] - p[j][1]) ** 2} = ${d}`, better ? `${d} (new)` : String(best)]);
    rec.snap(L.d, `Pair ${NAMES[i]}${NAMES[j]}: squared distance ${d}`, `${show(p[i])} to ${show(p[j])}: (${p[i][0] - p[j][0]})² + (${p[i][1] - p[j][1]})² = ${d}. Squared distances compare exactly like distances and stay whole numbers.`, { strips: [ptStrip('Points', p, { [i]: 'active', [j]: 'active' })], plot: plot(i, j, 'active'), table: tbl([rows.length - 1]) });
    if (better) { best = d; bi = i; bj = j; rec.snap(L.better, `New ${word} pair: ${NAMES[i]}${NAMES[j]}`, `${d} is ${far ? 'larger' : 'smaller'} than the best so far, so ${NAMES[i]}${NAMES[j]} becomes the ${word} pair.`, { plot: plot(i, j, 'done'), table: tbl([rows.length - 1]) }); }
  }
  rec.snap(L.ret, `The ${word} pair is ${NAMES[bi]}${NAMES[bj]}, distance √${best} = ${f4(Math.sqrt(best))}`, `All ${n * (n - 1) / 2} pairs were tried; the ${word} one is ${show(p[bi])} and ${show(p[bj])} with squared distance ${best}, so the distance is √${best} = ${f4(Math.sqrt(best))}. ${far ? 'The farthest pair is the diameter of the point set, and both points are always corners of the convex hull.' : 'Trying every pair takes n(n−1)/2 steps. A divide-and-conquer method finds the same pair in O(n log n) (see the Divide and conquer page).'}`, { strips: [ptStrip('Points', p, { [bi]: 'done', [bj]: 'done' })], plot: { title: 'The points and the best pair', points: labelled(p, { [bi]: 'done', [bj]: 'done' }), shapes: [{ kind: 'seg', pts: [p[bi], p[bj]], tone: 'done' }] }, table: tbl(), end: true });
  return rec.done({ answer: `${word[0].toUpperCase() + word.slice(1)} pair ${NAMES[bi]}${NAMES[bj]}: ${show(p[bi])} and ${show(p[bj])}, distance ${f4(Math.sqrt(best))}`, final: [String(best), String(bi), String(bj), f6(Math.sqrt(best))], output: [] });
}

/* ---------------------------------------------------------- circumcircle */

export const CIRC_CODE = [...HEAD,
  'bool circum(P a, P b, P c, double& cx, double& cy, double& r) {',
  '    ll d = 2 * (a.first * (b.second - c.second)',
  '              + b.first * (c.second - a.second)',
  '              + c.first * (a.second - b.second));',
  '    if (d == 0) return false;',
  '    ll a2 = a.first * a.first + a.second * a.second;',
  '    ll b2 = b.first * b.first + b.second * b.second;',
  '    ll c2 = c.first * c.first + c.second * c.second;',
  '    cx = (double)(a2 * (b.second - c.second)',
  '        + b2 * (c.second - a.second)',
  '        + c2 * (a.second - b.second)) / d;',
  '    cy = (double)(a2 * (c.first - b.first)',
  '        + b2 * (a.first - c.first)',
  '        + c2 * (b.first - a.first)) / d;',
  '    r = hypot(a.first - cx, a.second - cy);',
  '    return true;',
  '}'];
function traceCirc(a: Pt, b: Pt, c: Pt): DTrace {
  const C = CIRC_CODE;
  const L = { d: at(C, 'll d = 2 *'), line: at(C, 'if (d == 0)'), sq: at(C, 'll a2 ='), cx: at(C, 'cx = (double)'), cy: at(C, 'cy = (double)'), r: at(C, 'r = hypot') };
  const rec = new Rec();
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const pts3 = [a, b, c];
  const base = (): Plot => ({ title: 'Three points and the circle through them', points: labelled(pts3), shapes: [{ kind: 'poly', pts: pts3, tone: 'dim' }] });
  rec.snap(L.d, `d = ${d}`, `Every circle through A, B, C has its centre at the same distance from all three. The formulas share a denominator d = 2·(x_A(y_B − y_C) + x_B(y_C − y_A) + x_C(y_A − y_B)) = ${d}. It is 0 exactly when the three points are on one line.`, { strips: [ptStrip('Points', pts3)], plot: base(), facts: [{ label: 'd', value: String(d) }] });
  if (d === 0) {
    rec.snap(L.line, 'The points are on one line: no circle', 'A circle cannot pass through three points on a straight line (the "circle" would have an infinite radius).', { plot: base(), end: true });
    return rec.done({ answer: 'No circle: the points are on one line', final: ['none'], output: [] });
  }
  const sq = pts3.map((p) => p[0] * p[0] + p[1] * p[1]);
  rec.snap(L.sq, `Squares x² + y²: ${sq.join(', ')}`, `Each point's squared distance from the origin: A ${sq[0]}, B ${sq[1]}, C ${sq[2]}.`, { strips: [strip('x² + y²', sq)], plot: base(), facts: [{ label: 'd', value: String(d) }] });
  const cx = (sq[0] * (b[1] - c[1]) + sq[1] * (c[1] - a[1]) + sq[2] * (a[1] - b[1])) / d;
  const cy = (sq[0] * (c[0] - b[0]) + sq[1] * (a[0] - c[0]) + sq[2] * (b[0] - a[0])) / d;
  rec.snap(L.cx, `Centre x = ${f4(cx)}`, `x = (${sq[0]}·(${b[1] - c[1]}) + ${sq[1]}·(${c[1] - a[1]}) + ${sq[2]}·(${a[1] - b[1]})) / ${d} = ${f4(cx)}.`, { plot: base(), facts: [{ label: 'Centre x', value: f4(cx) }] });
  rec.snap(L.cy, `Centre y = ${f4(cy)}`, `y = (${sq[0]}·(${c[0] - b[0]}) + ${sq[1]}·(${a[0] - c[0]}) + ${sq[2]}·(${b[0] - a[0]})) / ${d} = ${f4(cy)}.`, { plot: { ...base(), points: [...labelled(pts3), { x: cx, y: cy, label: 'O', tone: 'active' }] }, facts: [{ label: 'Centre', value: `(${f4(cx)}, ${f4(cy)})` }] });
  const r = Math.hypot(a[0] - cx, a[1] - cy);
  rec.snap(L.r, `Radius = ${f4(r)}`, `The radius is the distance from the centre to A: √((${a[0]} − ${f4(cx)})² + (${a[1]} − ${f4(cy)})²) = ${f4(r)}. B and C are at the same distance (${f4(Math.hypot(b[0] - cx, b[1] - cy))} and ${f4(Math.hypot(c[0] - cx, c[1] - cy))}), which is the check that the centre is right.`, { plot: { title: 'Three points and the circle through them', points: [...labelled(pts3), { x: cx, y: cy, label: 'O', tone: 'active' }], shapes: [{ kind: 'circle', pts: [[cx, cy], a], tone: 'done' }] }, facts: [{ label: 'Centre', value: `(${f4(cx)}, ${f4(cy)})` }, { label: 'Radius', value: f4(r) }], end: true });
  return rec.done({ answer: `Centre (${f4(cx)}, ${f4(cy)}), radius ${f4(r)}`, final: [f6(cx), f6(cy), f6(r)], output: [] });
}

/* ------------------------------------------------------------ two circles */

export const TWO_CODE = [...HEAD,
  'int relation(P a, ll r1, P b, ll r2) {',
  '    ll dx = a.first - b.first, dy = a.second - b.second;',
  '    ll d2 = dx * dx + dy * dy;',
  '    ll s = (r1 + r2) * (r1 + r2), t = (r1 - r2) * (r1 - r2);',
  '    if (d2 == 0 && r1 == r2) return 5;',
  '    if (d2 > s) return 0;',
  '    if (d2 == s) return 1;',
  '    if (d2 > t) return 2;',
  '    if (d2 == t) return 3;',
  '    return 4;',
  '}'];
const REL = ['apart (no common point)', 'touching from outside (1 common point)', 'crossing (2 common points)', 'touching from inside (1 common point)', 'one inside the other (no common point)', 'the same circle'];
function traceTwo(a: Pt, r1: number, b: Pt, r2: number): DTrace {
  const C = TWO_CODE;
  const L = { d2: at(C, 'll d2 ='), st: at(C, 'll s ='), same: at(C, 'if (d2 == 0'), apart: at(C, 'if (d2 > s)'), ext: at(C, 'if (d2 == s)'), cross: at(C, 'if (d2 > t)'), int: at(C, 'if (d2 == t)'), inside: at(C, 'return 4;') };
  const rec = new Rec();
  const dd = d2(a, b), s = (r1 + r2) ** 2, t = (r1 - r2) ** 2;
  const plot = (tone: CellTone): Plot => ({ title: 'The two circles', points: [{ x: a[0], y: a[1], label: 'A', tone: 'default' }, { x: b[0], y: b[1], label: 'B', tone: 'default' }], shapes: [{ kind: 'circle', pts: [a, [a[0] + r1, a[1]]], tone }, { kind: 'circle', pts: [b, [b[0] + r2, b[1]]], tone: tone === 'default' ? 'active' : tone }] });
  rec.snap(L.d2, `Squared distance between centres = ${dd}`, `The centres are ${show(a)} and ${show(b)}, so d² = (${a[0] - b[0]})² + (${a[1] - b[1]})² = ${dd} (d = ${f4(Math.sqrt(dd))}). Comparing squares avoids square roots and rounding.`, { plot: plot('default'), facts: [{ label: 'd²', value: String(dd) }] });
  rec.snap(L.st, `Compare with (r₁ + r₂)² = ${s} and (r₁ − r₂)² = ${t}`, `With radii ${r1} and ${r2}: the circles are too far apart to meet when d > r₁ + r₂, touch from outside when d = r₁ + r₂, cross when |r₁ − r₂| < d < r₁ + r₂, touch from inside when d = |r₁ − r₂|, and sit one inside the other when d is smaller. Squared: ${s} and ${t}.`, { plot: plot('default'), facts: [{ label: 'd²', value: String(dd) }, { label: '(r₁+r₂)²', value: String(s) }, { label: '(r₁−r₂)²', value: String(t) }] });
  const code = dd === 0 && r1 === r2 ? 5 : dd > s ? 0 : dd === s ? 1 : dd > t ? 2 : dd === t ? 3 : 4;
  const line = [L.same, L.apart, L.ext, L.cross, L.int, L.inside][[5, 0, 1, 2, 3, 4].indexOf(code)];
  rec.snap(line, `The circles are ${REL[code]}`, `${[`d² = ${dd} is larger than ${s}.`, `d² = ${dd} equals (r₁ + r₂)² = ${s}.`, `d² = ${dd} is between ${t} and ${s}.`, `d² = ${dd} equals (r₁ − r₂)² = ${t}.`, `d² = ${dd} is smaller than ${t}.`, 'Same centre and same radius.'][code]} Result: ${REL[code]}.`, { plot: plot(code === 2 || code === 1 || code === 3 ? 'done' : 'default'), facts: [{ label: 'Relation', value: REL[code] }], end: true });
  return rec.done({ answer: `The circles are ${REL[code]}`, final: [String(code)], output: [] });
}

/* ------------------------------------------------------------- centroid */

export const CENT_CODE = [...HEAD,
  'bool centroid(const vector<P>& p, double& cx, double& cy) {',
  '    ll a2 = 0, sx = 0, sy = 0;',
  '    int n = p.size();',
  '    for (int i = 0; i < n; i++) {',
  '        P u = p[i], v = p[(i + 1) % n];',
  '        ll c = u.first * v.second - v.first * u.second;',
  '        a2 += c;',
  '        sx += (u.first + v.first) * c;',
  '        sy += (u.second + v.second) * c;',
  '    }',
  '    if (a2 == 0) return false;',
  '    cx = sx / (3.0 * a2);',
  '    cy = sy / (3.0 * a2);',
  '    return true;',
  '}'];
function traceCent(p: Pt[]): DTrace {
  const C = CENT_CODE, n = p.length;
  if (new Set(p.map(String)).size !== n) throw new Error('Corners: two corners are the same point');
  const L = { c: at(C, 'll c = u.first'), sx: at(C, 'sx += (u.first'), z: at(C, 'if (a2 == 0)'), cx: at(C, 'cx = sx /') , cy: at(C, 'cy = sy /') };
  const rec = new Rec();
  let a2 = 0, sx = 0, sy = 0; const rows: string[][] = [];
  const tbl = (hot: number[] = []) => grid('Edge by edge', ['Edge', 'c = x₁y₂ − x₂y₁', '(x₁ + x₂)·c', '(y₁ + y₂)·c'], rows, hot);
  const shape = (tone: CellTone, extra: Plot['points'] = []): Plot => ({ title: 'The polygon', points: [...labelled(p), ...extra], shapes: [{ kind: 'poly', pts: p, tone }] });
  for (let i = 0; i < n; i++) {
    const u = p[i], v = p[(i + 1) % n], c = u[0] * v[1] - v[0] * u[1];
    a2 += c; sx += (u[0] + v[0]) * c; sy += (u[1] + v[1]) * c;
    rows.push([`${NAMES[i]}→${NAMES[(i + 1) % n]}`, String(c), String((u[0] + v[0]) * c), String((u[1] + v[1]) * c)]);
    rec.snap(L.c, `Edge ${NAMES[i]}→${NAMES[(i + 1) % n]}: c = ${c}`, `c = ${u[0]}·${v[1]} − ${v[0]}·${u[1]} = ${c}. It is the same shoelace term as for the area; here it also weights each edge's contribution to the balance point.`, { plot: shape('default'), table: tbl([rows.length - 1]), facts: [{ label: 'Twice area so far', value: String(a2) }] });
    rec.snap(L.sx, `Running sums: Σx-terms ${sx}, Σy-terms ${sy}`, `Add (x₁ + x₂)·c = ${(u[0] + v[0]) * c} to the x sum and (y₁ + y₂)·c = ${(u[1] + v[1]) * c} to the y sum.`, { plot: shape('default'), table: tbl([rows.length - 1]), facts: [{ label: 'Twice area so far', value: String(a2) }, { label: 'x sum', value: String(sx) }, { label: 'y sum', value: String(sy) }] });
  }
  if (a2 === 0) { rec.snap(L.z, 'The area is 0: no centroid', 'The corners are on one line, so the shape has no area to balance.', { plot: shape('bad'), table: tbl(), end: true }); return rec.done({ answer: 'No centroid: the area is 0', final: ['none'], output: [] }); }
  const cx = sx / (3 * a2), cy = sy / (3 * a2);
  rec.snap(L.cx, `Centroid x = ${sx} / (3·${a2}) = ${f4(cx)}`, `The centroid is the balance point of the flat polygon. x = Σ(x₁ + x₂)·c / (6A) with A = ${a2}/2, which is ${sx} / ${3 * a2} = ${f4(cx)}.`, { plot: shape('default'), table: tbl(), facts: [{ label: 'x', value: f4(cx) }] });
  rec.snap(L.cy, `Centroid y = ${sy} / (3·${a2}) = ${f4(cy)}`, `y = ${sy} / ${3 * a2} = ${f4(cy)}. The point (${f4(cx)}, ${f4(cy)}) is where a cardboard cut-out of this shape would balance on a pin. For a concave shape it can lie outside the shape.`, { plot: shape('done', [{ x: cx, y: cy, label: 'G', tone: 'active' }]), table: tbl(), facts: [{ label: 'Centroid', value: `(${f4(cx)}, ${f4(cy)})` }], end: true });
  return rec.done({ answer: `Centroid (${f4(cx)}, ${f4(cy)})`, final: [f6(cx), f6(cy)], output: [] });
}

/* -------------------------------------------------------------- line sweep */

export const SWEEP_CODE = [
  'int crossings(vector<array<int, 4>> s) {',
  '    vector<array<int, 4>> ev;',
  '    for (auto& g : s) {',
  '        int x1 = min(g[0], g[2]), x2 = max(g[0], g[2]);',
  '        int y1 = min(g[1], g[3]), y2 = max(g[1], g[3]);',
  '        if (y1 == y2) {',
  '            ev.push_back({x1, 0, y1, y1});',
  '            ev.push_back({x2, 2, y1, y1});',
  '        } else ev.push_back({x1, 1, y1, y2});',
  '    }',
  '    sort(ev.begin(), ev.end());',
  '    multiset<int> act;',
  '    int cnt = 0;',
  '    for (auto& e : ev) {',
  '        if (e[1] == 0) act.insert(e[2]);',
  '        else if (e[1] == 2) act.erase(act.find(e[2]));',
  '        else {',
  '            auto lo = act.lower_bound(e[2]);',
  '            cnt += distance(lo, act.upper_bound(e[3]));',
  '        }',
  '    }',
  '    return cnt;',
  '}'];
function traceSweep(segs: number[][]): DTrace {
  const C = SWEEP_CODE;
  const L = { sort: at(C, 'sort(ev.begin()'), add: at(C, 'act.insert(e[2]);'), rem: at(C, 'act.erase('), q: at(C, 'cnt += distance'), ret: at(C, 'return cnt;') };
  const rec = new Rec();
  const ev: number[][] = [];
  segs.forEach((g) => {
    const x1 = Math.min(g[0], g[2]), x2 = Math.max(g[0], g[2]), y1 = Math.min(g[1], g[3]), y2 = Math.max(g[1], g[3]);
    if (x1 !== x2 && y1 !== y2) throw new Error('Segments: each segment must be horizontal or vertical (same y, or same x, at both ends)');
    if (y1 === y2) { ev.push([x1, 0, y1, y1]); ev.push([x2, 2, y1, y1]); } else ev.push([x1, 1, y1, y2]);
  });
  ev.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2] || p[3] - q[3]);
  const ylo = Math.min(...segs.flatMap((g) => [g[1], g[3]])) - 1, yhi = Math.max(...segs.flatMap((g) => [g[1], g[3]])) + 1;
  const segPts = (g: number[]): Pt[] => [[g[0], g[1]], [g[2], g[3]]];
  const plot = (sweepX: number | null, hits: Pt[], activeY: number[]): Plot => ({ title: 'The segments and the sweep line', points: hits.map((h) => ({ x: h[0], y: h[1], tone: 'bad' as CellTone })), shapes: [...segs.map((g) => ({ kind: 'seg' as const, pts: segPts(g), tone: (g[1] === g[3] && activeY.includes(g[1]) ? 'active' : 'default') as CellTone })), ...(sweepX === null ? [] : [{ kind: 'seg' as const, pts: [[sweepX, ylo], [sweepX, yhi]] as Pt[], tone: 'dim' as CellTone }])] });
  const rows: string[][] = []; const act: number[] = []; let cnt = 0; const hits: Pt[] = [];
  const tbl = (hot: number[] = []) => grid('Events in order', ['x', 'Event', 'Horizontal lines active (y)', 'Crossings so far'], rows, hot);
  rec.snap(L.sort, `${plural(ev.length, 'event')}, sorted by x`, `A line sweep moves a vertical line from left to right and only stops at events: a horizontal segment starting (add its y to the active list), a vertical segment (count the active y values inside its range, since each one is a crossing) and a horizontal segment ending (remove its y). At the same x, adds come before queries and queries before removals, so touching counts as crossing. Only horizontal-with-vertical crossings are counted.`, { strips: [strip('Events (x, kind)', ev.map((e) => `x=${e[0]} ${['add', 'ask', 'remove'][e[1]]}`))], plot: plot(null, [], []), table: tbl() });
  ev.forEach((e) => {
    const sorted = () => act.slice().sort((a, b) => a - b);
    if (e[1] === 0) { act.push(e[2]); rows.push([String(e[0]), `add y = ${e[2]}`, sorted().join(', ') || '-', String(cnt)]); rec.snap(L.add, `x = ${e[0]}: a horizontal line at y = ${e[2]} starts`, `Add ${e[2]} to the active list: ${sorted().join(', ')}.`, { plot: plot(e[0], hits, sorted()), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(cnt) }] }); }
    else if (e[1] === 2) { act.splice(act.indexOf(e[2]), 1); rows.push([String(e[0]), `remove y = ${e[2]}`, sorted().join(', ') || '-', String(cnt)]); rec.snap(L.rem, `x = ${e[0]}: the line at y = ${e[2]} ends`, `Remove ${e[2]}. Active now: ${sorted().join(', ') || 'none'}.`, { plot: plot(e[0], hits, sorted()), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(cnt) }] }); }
    else {
      const inside = act.filter((y) => y >= e[2] && y <= e[3]); cnt += inside.length; inside.forEach((y) => hits.push([e[0], y]));
      rows.push([String(e[0]), `ask y ${e[2]} to ${e[3]}`, sorted().join(', ') || '-', String(cnt)]);
      rec.snap(L.q, `x = ${e[0]}: vertical segment from y = ${e[2]} to ${e[3]}`, `Active y values inside ${e[2]}..${e[3]}: ${inside.join(', ') || 'none'}. That is ${plural(inside.length, 'crossing')}, so the total is ${cnt}.`, { plot: plot(e[0], hits, sorted()), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(cnt) }] });
    }
  });
  rec.snap(L.ret, `${plural(cnt, 'crossing')} in total`, `Sweeping took one sort and one pass. Comparing every pair would take n² steps; the sweep with an ordered list takes O(n log n + k) for k crossings.`, { plot: plot(null, hits, []), table: tbl([rows.length - 1]), facts: [{ label: 'Crossings', value: String(cnt) }], end: true });
  return rec.done({ answer: `${plural(cnt, 'crossing')}`, final: [String(cnt)], output: [] });
}

/* ------------------------------------------------------------ registry */

const one = (t: string, label: string): Pt => points(t, label, 1, 1)[0];
export const GEO2_METHODS: MethodInfo[] = [
  { id: 'closest', name: 'Closest pair of points', code: CLOSE_CODE, time: 'O(n²)', fields: [{ label: 'Points (x y x y …)', hint: '2 to 8 points, whole numbers from -20 to 20' }],
    examples: [{ label: 'Scattered', values: ['0 0 5 5 1 2 7 1 6 6'] }, { label: 'Two close together', values: ['0 0 10 10 -8 5 10 11 3 -7'] }, { label: 'On a line', values: ['0 0 3 0 4 0 9 0'] }, { label: 'Just two', values: ['1 1 4 5'] }],
    summary: 'Find the two points that are nearest to each other by trying every pair.', rule: 'For every pair, compute dx² + dy² and keep the smallest. Square roots are only needed to report the distance.', shortcut: 'Compare squared distances: same order, whole numbers.', mistake: 'Computing the square root for every pair; it only wastes time and adds rounding.',
    run: (v) => tracePair(points(v[0], 'Points', 2, 8), false) },
  { id: 'farthest', name: 'Farthest pair of points', code: FAR_CODE, time: 'O(n²)', fields: [{ label: 'Points (x y x y …)', hint: '2 to 8 points, whole numbers from -20 to 20' }],
    examples: [{ label: 'Scattered', values: ['0 0 5 5 1 2 7 1 6 6'] }, { label: 'Corners and centre', values: ['0 0 6 0 6 4 0 4 3 2'] }, { label: 'On a line', values: ['0 0 3 0 4 0 9 0'] }, { label: 'Just two', values: ['1 1 4 5'] }],
    summary: 'Find the two points that are furthest apart (the diameter of the set).', rule: 'For every pair, compute dx² + dy² and keep the largest.', shortcut: 'Both ends of the farthest pair are corners of the convex hull, so only hull points need checking in a faster method.', mistake: 'Assuming the farthest pair includes the point furthest from the middle; it need not.',
    run: (v) => tracePair(points(v[0], 'Points', 2, 8), true) },
  { id: 'circum', name: 'Circle through three points', code: CIRC_CODE, time: 'O(1)', fields: [{ label: 'Point A (x y)', hint: 'two whole numbers' }, { label: 'Point B (x y)', hint: 'two whole numbers' }, { label: 'Point C (x y)', hint: 'two whole numbers' }],
    examples: [{ label: 'Right triangle', values: ['0 0', '4 0', '0 3'] }, { label: 'Off-centre', values: ['1 1', '5 2', '3 6'] }, { label: 'Unit-ish circle', values: ['0 5', '5 0', '0 -5'] }, { label: 'On one line', values: ['0 0', '1 1', '2 2'] }],
    summary: 'The one circle that passes through three points that are not on a line.', rule: 'With d = 2·(x_A(y_B − y_C) + x_B(y_C − y_A) + x_C(y_A − y_B)), the centre is found from the squares x² + y² of the points, divided by d.', shortcut: 'The centre of a right triangle\'s circle is the middle of its longest side.', mistake: 'Not checking for d = 0; three points on a line have no circle.',
    run: (v) => traceCirc(one(v[0], 'Point A'), one(v[1], 'Point B'), one(v[2], 'Point C')) },
  { id: 'twocircles', name: 'Two circles', code: TWO_CODE, time: 'O(1)', fields: [{ label: 'Centre 1 (x y)', hint: 'two whole numbers' }, { label: 'Radius 1', hint: 'a whole number from 1 to 15' }, { label: 'Centre 2 (x y)', hint: 'two whole numbers' }, { label: 'Radius 2', hint: 'a whole number from 1 to 15' }],
    examples: [{ label: 'Crossing', values: ['0 0', '5', '6 0', '3'] }, { label: 'Touching from outside', values: ['0 0', '3', '7 0', '4'] }, { label: 'One inside the other', values: ['0 0', '8', '1 1', '2'] }, { label: 'Far apart', values: ['-8 0', '2', '8 3', '3'] }, { label: 'Touching from inside', values: ['0 0', '6', '3 0', '3'] }],
    summary: 'Say how two circles meet: apart, touching, crossing or nested.', rule: 'Compare d² with (r₁ + r₂)² and (r₁ − r₂)².', shortcut: 'Everything is whole numbers, so touching is detected exactly (d² equal).', mistake: 'Using rounded square roots; touching circles can then look like they cross or miss.',
    run: (v) => { const r = (t: string, l: string) => { const n = ints(t, l, 1, 1, 1, 15); return n[0]; }; return traceTwo(one(v[0], 'Centre 1'), r(v[1], 'Radius 1'), one(v[2], 'Centre 2'), r(v[3], 'Radius 2')); } },
  { id: 'centroid', name: 'Centroid of a polygon', code: CENT_CODE, time: 'O(n)', fields: [{ label: 'Corners (x y x y …)', hint: 'A polygon of 3 to 8 corners, in order' }],
    examples: [{ label: 'Rectangle', values: ['0 0 6 0 6 4 0 4'] }, { label: 'Triangle', values: ['0 0 6 0 0 6'] }, { label: 'L shape', values: ['0 0 4 0 4 2 2 2 2 4 0 4'] }, { label: 'Clockwise order', values: ['0 0 0 4 6 4 6 0'] }],
    summary: 'Find the balance point of a flat polygon.', rule: 'With c = x₁y₂ − x₂y₁ per edge and A₂ = Σc: x̄ = Σ(x₁ + x₂)c / (3A₂), ȳ = Σ(y₁ + y₂)c / (3A₂).', shortcut: 'A triangle\'s centroid is simply the average of its three corners.', mistake: 'Averaging the corners of a polygon with more than 3 corners; that is not its balance point.',
    run: (v) => traceCent(points(v[0], 'Corners', 3, 8)) },
  { id: 'sweep', name: 'Line sweep: crossings of horizontal and vertical segments', code: SWEEP_CODE, time: 'O(n log n + k)', fields: [{ label: 'Segments (x y x y, each horizontal or vertical)', hint: '2 to 7 segments, four whole numbers each' }],
    examples: [{ label: 'A grid of four', values: ['0 1 6 1 0 4 6 4 2 -1 2 6 4 0 4 5'] }, { label: 'Touching ends', values: ['0 0 4 0 4 0 4 3'] }, { label: 'No crossings', values: ['0 0 3 0 5 -2 5 4'] }, { label: 'Five segments', values: ['0 2 8 2 1 -2 1 5 3 -2 3 5 6 0 6 6 2 5 7 5'] }],
    summary: 'Count where horizontal segments cross vertical ones, by sweeping a vertical line left to right.', rule: 'Events sorted by x: a horizontal segment adds its y when it starts and removes it when it ends; a vertical segment counts the active y values inside its range.', shortcut: 'Only the events matter, so the work follows the number of segments and crossings, not every pair.', mistake: 'Processing removals before queries at the same x, which misses crossings at a segment\'s very end.',
    run: (v) => { const n = ints(v[0], 'Segments', 8, 28, -20, 20); if (n.length % 4) throw new Error('Segments: give four numbers for each segment'); const segs: number[][] = []; for (let i = 0; i < n.length; i += 4) segs.push(n.slice(i, i + 4)); return traceSweep(segs); } },
];
