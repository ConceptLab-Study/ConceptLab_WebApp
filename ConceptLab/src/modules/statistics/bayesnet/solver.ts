import { Steps, fmt, fmtP, lineOf, need, row, type Plot, type VizTrace } from '../shared/viz';
import type { AlgoInfo, PageConfig } from '../shared/StatsPage';

/** A small Bayesian network of true/false variables: answer a query by enumeration, or test d-separation. */
export type BnId = 'enumeration' | 'dsep';
export const IDS: readonly BnId[] = ['enumeration', 'dsep'];

export const ENUM_CODE: readonly string[] = [
  'struct Node { vector<int> parents; vector<double> cpt; };',
  '',
  '// cpt[k] = P(node true) when the parents form row k of the table',
  '// (first parent most significant; true first: TT, TF, FT, FF)',
  'double joint(const vector<Node>& net, int mask) {',
  '    double p = 1;',
  '    for (size_t i = 0; i < net.size(); i++) {',
  '        int k = 0;',
  '        for (int par : net[i].parents)',
  '            k = 2 * k + (((mask >> par) & 1) ? 0 : 1);',
  '        double pt = net[i].cpt[k];',
  '        p *= ((mask >> i) & 1) ? pt : 1 - pt;',
  '    }',
  '    return p;',
  '}',
  '',
  '// bit i of a mask is 1 when node i is true',
  'double query(const vector<Node>& net, int q,',
  '              int evMask, int evVal) {',
  '    int n = net.size();',
  '    double pTrue = 0, pFalse = 0;',
  '    for (int m = 0; m < (1 << n); m++) {',
  '        if ((m & evMask) != evVal) continue;',
  '        if ((m >> q) & 1) pTrue += joint(net, m);',
  '        else pFalse += joint(net, m);',
  '    }',
  '    return pTrue / (pTrue + pFalse);',
  '}',
];
export const DSEP_CODE: readonly string[] = [
  '// parents[i] lists the parents of node i; z is a mask of the',
  '// given nodes. Returns true if x and y are d-separated by z.',
  'bool dSeparated(const vector<vector<int>>& parents,',
  '                int x, int y, int z) {',
  '    int n = parents.size();',
  '    int keep = (1 << x) | (1 << y) | z;       // ancestral set',
  '    for (bool grew = true; grew; ) {',
  '        grew = false;',
  '        for (int i = 0; i < n; i++) {',
  '            if (!((keep >> i) & 1)) continue;',
  '            for (int par : parents[i]) {',
  '                if ((keep >> par) & 1) continue;',
  '                keep |= 1 << par;',
  '                grew = true;',
  '            }',
  '        }',
  '    }',
  '    vector<vector<bool>> adj(n, vector<bool>(n, false));',
  '    for (int i = 0; i < n; i++) {',
  '        if (!((keep >> i) & 1)) continue;',
  '        for (int a : parents[i]) {',
  '            adj[a][i] = adj[i][a] = true;       // drop arrows',
  '            for (int b : parents[i])',
  '                if (a != b) adj[a][b] = true;   // marry parents',
  '        }',
  '    }',
  '    int seen = 1 << x;                    // search, skipping z',
  '    vector<int> stack = {x};',
  '    while (!stack.empty()) {',
  '        int u = stack.back(); stack.pop_back();',
  '        for (int w = 0; w < n; w++) {',
  '            if (!adj[u][w] || ((seen >> w) & 1)) continue;',
  '            if ((z >> w) & 1) continue;',
  '            seen |= 1 << w;',
  '            stack.push_back(w);',
  '        }',
  '    }',
  '    return !((seen >> y) & 1);',
  '}',
];
export const CODE: Readonly<Record<BnId, readonly string[]>> = { enumeration: ENUM_CODE, dsep: DSEP_CODE };
export const LINES = {
  enumeration: { joint: lineOf(ENUM_CODE, 'p *= ((mask >> i)'), filter: lineOf(ENUM_CODE, 'if ((m & evMask) != evVal) continue;'), sumT: lineOf(ENUM_CODE, 'pTrue += joint'), sumF: lineOf(ENUM_CODE, 'pFalse += joint'), norm: lineOf(ENUM_CODE, 'return pTrue / (pTrue + pFalse);') },
  dsep: { ancestral: lineOf(DSEP_CODE, 'keep |= 1 << par;'), moral: lineOf(DSEP_CODE, 'adj[a][i] = adj[i][a] = true;'), marry: lineOf(DSEP_CODE, 'if (a != b) adj[a][b] = true;'), skip: lineOf(DSEP_CODE, 'if ((z >> w) & 1) continue;'), reach: lineOf(DSEP_CODE, 'seen |= 1 << w;'), answer: lineOf(DSEP_CODE, 'return !((seen >> y) & 1);') },
} as const;

export interface BNode { name: string; parents: number[]; cpt: number[] }
const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/** One node per line: `Name: p` or `Name | Parent1 Parent2: p1 p2 ...`, the p values being P(Name = true) for TT, TF, FT, FF. */
export function parseNetwork(text: string): BNode[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  need(lines.length >= 2 && lines.length <= 6, 'Enter 2 to 6 nodes, one per line');
  const raw = lines.map((l, i) => {
    const colon = l.indexOf(':');
    need(colon > 0, `Line ${i + 1} needs a colon, for example  Alarm | Burglary Earthquake: 0.95 0.94 0.29 0.001`);
    const [head, ...rest] = l.slice(0, colon).split('|');
    need(rest.length <= 1, `Line ${i + 1} has more than one "|"`);
    const name = head.trim(), parents = (rest[0] ?? '').split(/[\s,]+/).filter(Boolean);
    need(NAME.test(name), `"${name}" is not a valid name (use letters, digits and underscores, starting with a letter)`);
    const probs = l.slice(colon + 1).split(/[\s,]+/).filter(Boolean).map((t) => Number(t));
    return { name, parents, probs, line: i + 1 };
  });
  const names = raw.map((r) => r.name);
  need(new Set(names).size === names.length, 'Two nodes have the same name');
  const net: BNode[] = raw.map((r) => {
    need(r.parents.length <= 3, `${r.name} has more than 3 parents`);
    const idx = r.parents.map((p) => { const k = names.indexOf(p); need(k >= 0, `${r.name} lists the parent "${p}", which is not a node`); need(p !== r.name, `${r.name} cannot be its own parent`); return k; });
    need(new Set(idx).size === idx.length, `${r.name} lists the same parent twice`);
    const want = 2 ** idx.length;
    need(r.probs.length === want && r.probs.every((p) => Number.isFinite(p)), `${r.name} needs ${want} probabilit${want === 1 ? 'y' : 'ies'} (one for each combination of its ${idx.length} parent${idx.length === 1 ? '' : 's'}), but line ${r.line} has ${r.probs.length}`);
    need(r.probs.every((p) => p >= 0 && p <= 1), `Probabilities for ${r.name} must be from 0 to 1`);
    return { name: r.name, parents: idx, cpt: r.probs };
  });
  topoLayers(net);
  return net;
}
/** Layer of each node (longest path from a root); throws when the network has a cycle. */
export function topoLayers(net: readonly BNode[]): number[] {
  const layer = net.map(() => -1);
  const visit = (i: number, stack: number[]): number => {
    if (layer[i] >= 0) return layer[i];
    need(!stack.includes(i), 'The network has a cycle (a node is its own ancestor); a Bayesian network must be acyclic');
    layer[i] = 1 + Math.max(-1, ...net[i].parents.map((p) => visit(p, [...stack, i])));
    return layer[i];
  };
  net.forEach((_, i) => visit(i, []));
  return layer;
}

const bit = (mask: number, i: number) => (mask >> i) & 1;
export function jointProb(net: readonly BNode[], mask: number): number {
  let p = 1;
  for (let i = 0; i < net.length; i++) {
    let k = 0;
    for (const par of net[i].parents) k = 2 * k + (bit(mask, par) ? 0 : 1);
    const pt = net[i].cpt[k];
    p *= bit(mask, i) ? pt : 1 - pt;
  }
  return p;
}
export function enumerate(net: readonly BNode[], q: number, evMask: number, evVal: number): { pTrue: number; pFalse: number } {
  let pTrue = 0, pFalse = 0;
  for (let m = 0; m < 1 << net.length; m++) {
    if ((m & evMask) !== evVal) continue;
    if (bit(m, q)) pTrue += jointProb(net, m); else pFalse += jointProb(net, m);
  }
  return { pTrue, pFalse };
}
/** The moralised-ancestral-graph test, step by step as in the C++ listing. */
export function dSeparation(parents: readonly (readonly number[])[], x: number, y: number, z: number): { separated: boolean; keep: number; adj: boolean[][]; seen: number } {
  const n = parents.length;
  let keep = (1 << x) | (1 << y) | z;
  for (let grew = true; grew; ) {
    grew = false;
    for (let i = 0; i < n; i++) {
      if (!bit(keep, i)) continue;
      for (const par of parents[i]) if (!bit(keep, par)) { keep |= 1 << par; grew = true; }
    }
  }
  const adj = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  for (let i = 0; i < n; i++) {
    if (!bit(keep, i)) continue;
    for (const a of parents[i]) { adj[a][i] = adj[i][a] = true; for (const b of parents[i]) if (a !== b) adj[a][b] = true; }
  }
  let seen = 1 << x;
  const stack = [x];
  while (stack.length) {
    const u = stack.pop()!;
    for (let w = 0; w < n; w++) {
      if (!adj[u][w] || bit(seen, w) || bit(z, w)) continue;
      seen |= 1 << w; stack.push(w);
    }
  }
  return { separated: !bit(seen, y), keep, adj, seen };
}

function layout(net: readonly BNode[]) {
  const layer = topoLayers(net), pos = new Map<number, { x: number; y: number }>();
  const byLayer = new Map<number, number[]>();
  net.forEach((_, i) => { (byLayer.get(layer[i]) ?? byLayer.set(layer[i], []).get(layer[i])!).push(i); });
  for (const [l, ids] of byLayer) ids.forEach((id, j) => pos.set(id, { x: (640 * (j + 1)) / (ids.length + 1), y: 45 + l * 85 }));
  return (i: number) => pos.get(i)!;
}
function netPlot(net: readonly BNode[], opts: { show?: readonly number[]; notes?: Readonly<Record<number, string>>; active?: readonly number[]; edges?: 'arrows' | 'plain' | 'moral'; remove?: number; moral?: readonly (readonly [number, number])[] } = {}): Plot {
  const at = layout(net), show = opts.show ?? net.map((_, i) => i), map = new Map(show.map((id, k) => [id, k]));
  const nodes = show.map((id) => ({ label: net[id].name, x: at(id).x, y: at(id).y, note: opts.notes?.[id] }));
  const edges: { from: number; to: number; undirected?: boolean; dashed?: boolean }[] = [];
  net.forEach((nd, i) => { for (const p of nd.parents) if (map.has(i) && map.has(p)) edges.push({ from: map.get(p)!, to: map.get(i)!, undirected: opts.edges !== 'arrows' }); });
  for (const [a, b] of opts.moral ?? []) if (map.has(a) && map.has(b)) edges.push({ from: map.get(a)!, to: map.get(b)!, undirected: true, dashed: true });
  return { kind: 'graph', nodes, edges, active: (opts.active ?? []).flatMap((a) => (map.has(a) ? [map.get(a)!] : [])) };
}

const tf = (b: number) => (b ? 'T' : 'F');
function parseAssign(text: string, net: readonly BNode[]): { mask: number; val: number; list: [number, number][] } {
  let mask = 0, val = 0;
  const list: [number, number][] = [];
  for (const part of text.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
    const m = /^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(T|F|true|false|1|0)$/i.exec(part);
    need(!!m, `"${part}" is not like Name=T or Name=F`);
    const k = net.findIndex((n) => n.name === m![1]);
    need(k >= 0, `"${m![1]}" is not a node`);
    need(!bit(mask, k), `${m![1]} appears twice in the evidence`);
    const v = /^(t|true|1)$/i.test(m![2]) ? 1 : 0;
    mask |= 1 << k; val |= v << k; list.push([k, v]);
  }
  return { mask, val, list };
}
const nodeIdx = (net: readonly BNode[], name: string, what: string) => {
  const k = net.findIndex((n) => n.name === name.trim());
  need(k >= 0, `${what} "${name.trim()}" is not a node of the network`);
  return k;
};

export function traceEnumeration(v: Readonly<Record<string, string>>): VizTrace {
  const net = parseNetwork(v.net), n = net.length, q = nodeIdx(net, v.query, 'The query variable');
  const ev = parseAssign(v.evidence, net);
  need(!bit(ev.mask, q), 'The query variable cannot also be in the evidence');
  const L = LINES.enumeration, s = new Steps(), qn = net[q].name;
  const evText = ev.list.length ? ev.list.map(([k, b]) => `${net[k].name} = ${tf(b)}`).join(', ') : 'no evidence';
  const notes: Record<number, string> = {};
  for (const [k, b] of ev.list) notes[k] = `= ${tf(b)}`;
  s.add(undefined, `Find P(${qn} = T | ${evText})`, `Each node stores the probability of being true given its parents (its conditional probability table, CPT). Multiplying one entry per node gives the probability of any full assignment: the joint probability. To answer a question, add up the joint probabilities of every assignment that agrees with the evidence and split them by the value of ${qn}.`, { plot: netPlot(net, { notes, active: [q, ...ev.list.map(([k]) => k)] }), results: [row('Nodes', String(n)), row('Query', qn), row('Evidence', evText)] });
  const rows: { m: number; p: number }[] = [];
  for (let m = 0; m < 1 << n; m++) if ((m & ev.mask) === ev.val) rows.push({ m, p: jointProb(net, m) });
  s.add(L.filter, `${rows.length} of ${1 << n} assignments agree with the evidence`, `Every node is true or false, so there are 2^${n} = ${1 << n} assignments. Only those where ${ev.list.length ? evText : 'anything goes'} are kept: ${rows.length}.`, { results: [row('Assignments kept', String(rows.length))] });
  const factor = (m: number) => net.map((nd, i) => { let k = 0; for (const par of nd.parents) k = 2 * k + (bit(m, par) ? 0 : 1); const pt = nd.cpt[k]; return fmt(bit(m, i) ? pt : 1 - pt); }).join(' × ');
  const header = [...net.map((nd) => nd.name), 'Product of CPT entries', 'Joint P'];
  const tableRows = rows.map((r) => [...net.map((_, i) => tf(bit(r.m, i))), factor(r.m), fmtP(r.p)]);
  s.add(L.joint, 'Joint probability of each kept assignment', 'For each assignment multiply, node by node, the CPT entry that matches the values of the node and of its parents (read the factors left to right in the node order). The result is the joint probability.', { table: { headers: header, rows: tableRows }, results: [row('Total of joint P', fmtP(rows.reduce((a, r) => a + r.p, 0)))] });
  const { pTrue, pFalse } = enumerate(net, q, ev.mask, ev.val);
  const hiT = rows.flatMap((r, i) => (bit(r.m, q) ? [i] : [])), hiF = rows.flatMap((r, i) => (bit(r.m, q) ? [] : [i]));
  s.add(L.sumT, `Rows with ${qn} = T add to ${fmtP(pTrue)}`, `Adding the joint probabilities of the kept rows where ${qn} is true gives ${fmtP(pTrue)}.`, { table: { headers: header, rows: tableRows, highlight: hiT }, results: [row(`Sum, ${qn} = T`, fmtP(pTrue))] });
  s.add(L.sumF, `Rows with ${qn} = F add to ${fmtP(pFalse)}`, `The rows where ${qn} is false add to ${fmtP(pFalse)}.`, { table: { headers: header, rows: tableRows, highlight: hiF }, results: [row(`Sum, ${qn} = F`, fmtP(pFalse))] });
  const total = pTrue + pFalse;
  need(total > 0, 'The evidence is impossible under this network (its probability is 0), so the conditional probability is undefined');
  const p = pTrue / total;
  s.add(L.norm, `P(${qn} = T | ${evText}) = ${fmtP(pTrue)} ÷ ${fmtP(total)} = ${fmtP(p)}`, `The two sums are not yet probabilities (they add to ${fmtP(total)}, which is the probability of the evidence itself). Dividing by that total (normalising) gives P(${qn} = T | evidence) = ${fmtP(p)} and P(${qn} = F | evidence) = ${fmtP(1 - p)}.`, { plot: { kind: 'bars', labels: [`${qn} = T`, `${qn} = F`], values: [p, 1 - p] }, results: [row('P(evidence)', fmtP(total)), row(`P(${qn} = T | e)`, fmtP(p)), row(`P(${qn} = F | e)`, fmtP(1 - p))] });
  return s.finish(`P(${qn} = T | ${evText}) = ${fmtP(p)}, P(${qn} = F | ${evText}) = ${fmtP(1 - p)}`, { p, pFalse: 1 - p, evidence: total });
}

export function traceDsep(v: Readonly<Record<string, string>>): VizTrace {
  const net = parseNetwork(v.net), x = nodeIdx(net, v.dx, 'The first variable'), y = nodeIdx(net, v.dy, 'The second variable');
  need(x !== y, 'Choose two different variables');
  let z = 0;
  const zs: number[] = [];
  for (const nm of v.dz.split(/[,;\s]+/).filter(Boolean)) { const k = nodeIdx(net, nm, 'The given variable'); need(k !== x && k !== y, `${nm} is one of the two variables, so it cannot also be given`); if (!bit(z, k)) { z |= 1 << k; zs.push(k); } }
  const r = dSeparation(net.map((nd) => nd.parents), x, y, z), L = LINES.dsep, s = new Steps();
  const names = (mask: number) => net.flatMap((nd, i) => (bit(mask, i) ? [nd.name] : [])).join(', ') || 'none';
  const zNotes: Record<number, string> = {};
  for (const k of zs) zNotes[k] = 'given';
  const nx = net[x].name, ny = net[y].name, given = zs.length ? zs.map((k) => net[k].name).join(', ') : 'nothing';
  s.add(undefined, `Are ${nx} and ${ny} independent given ${given}?`, `Two variables are d-separated by Z when every path between them is blocked; then, whatever the numbers in the tables are, they are independent given Z. The moralised ancestral graph method decides this in four moves: keep only the ancestors, marry the parents, drop the arrows, remove Z and look for a path.`, { plot: netPlot(net, { notes: zNotes, active: [x, y] }), results: [row('X', nx), row('Y', ny), row('Given Z', given)] });
  const keepList = net.flatMap((_, i) => (bit(r.keep, i) ? [i] : []));
  s.add(L.ancestral, `Ancestral set: ${names(r.keep)}`, `Keep ${nx}, ${ny}, the given nodes and all of their ancestors (parents, grandparents and so on). Everything else cannot affect the answer and is thrown away.`, { plot: netPlot(net, { show: keepList, notes: zNotes, active: [x, y], edges: 'arrows' }), results: [row('Kept nodes', names(r.keep))] });
  const married: [number, number][] = [];
  net.forEach((nd, i) => { if (!bit(r.keep, i)) return; for (let a = 0; a < nd.parents.length; a++) for (let b = a + 1; b < nd.parents.length; b++) married.push([nd.parents[a], nd.parents[b]]); });
  const dedupe = married.filter(([a, b], i) => married.findIndex(([c, d]) => (c === a && d === b) || (c === b && d === a)) === i);
  s.add(L.marry, married.length ? `Marry the parents: ${dedupe.map(([a, b]) => `${net[a].name}–${net[b].name}`).join(', ')}` : 'No parents to marry', 'If two nodes share a child, join them with a new edge (dashed). This is what makes a collider open once the child is observed or kept: two causes of the same effect become linked.', { plot: netPlot(net, { show: keepList, notes: zNotes, active: [x, y], edges: 'arrows', moral: dedupe }), results: [row('Added edges', String(dedupe.length))] });
  s.add(L.moral, 'Drop the arrows', 'Direction no longer matters: the graph is now undirected.', { plot: netPlot(net, { show: keepList, notes: zNotes, active: [x, y], edges: 'plain', moral: dedupe }) });
  const rest = keepList.filter((i) => !bit(z, i));
  s.add(L.skip, zs.length ? `Remove the given nodes: ${given}` : 'Nothing is given, so nothing is removed', 'Observed nodes block the paths that go through them, so they are deleted together with their edges.', { plot: netPlot(net, { show: rest, active: [x, y], edges: 'plain', moral: dedupe }) });
  const reached = net.flatMap((_, i) => (bit(r.seen, i) ? [i] : []));
  s.add(L.reach, `Reachable from ${nx}: ${names(r.seen)}`, `Search outwards from ${nx} along the remaining edges. These nodes can be reached: ${names(r.seen)}.`, { plot: netPlot(net, { show: rest, active: reached, edges: 'plain', moral: dedupe }), results: [row(`Reachable from ${nx}`, names(r.seen))] });
  s.add(L.answer, r.separated ? `${ny} is not reachable: d-separated` : `${ny} is reachable: d-connected`, r.separated ? `There is no path from ${nx} to ${ny}, so they are d-separated given ${given}: they are independent for every choice of probabilities.` : `${ny} can be reached from ${nx}, so they are d-connected given ${given}: for generic probabilities they are dependent. (Being d-connected does not force dependence for every table, but d-separation always guarantees independence.)`, { results: [row('Result', r.separated ? 'd-separated (independent)' : 'd-connected (dependent)')] });
  return s.finish(`${nx} and ${ny} are ${r.separated ? 'd-separated' : 'd-connected'} given ${given}${r.separated ? ': independent' : ': generally dependent'}`, { separated: r.separated ? 1 : 0, kept: reached.length });
}

const info = (name: string, summary: string, rule: string, shortcut: string, mistake: string, time: string, space: string, code: readonly string[]): AlgoInfo => ({ name, summary, rule, shortcut, mistake, time, space, code });
export const ALGORITHMS: Readonly<Record<BnId, AlgoInfo>> = {
  enumeration: info('Query by enumeration', 'Compute P(query | evidence) in a network by adding up joint probabilities.', 'P(x₁…xₙ) = ∏ P(xᵢ | parents(xᵢ)); P(q | e) = Σ joint(q, e, hidden) ÷ Σ joint(e, hidden).', 'The two sums over q = T and q = F add to P(evidence).', 'Forgetting to divide by the total, or entering a CPT in the wrong parent order.', 'O(n · 2ⁿ)', 'O(n)', ENUM_CODE),
  dsep: info('d-separation', 'Decide from the picture alone whether two variables are independent given others.', 'Keep ancestors, marry parents, drop arrows, delete Z; separated when no path remains.', 'A chain or fork is blocked by observing the middle; a collider is opened by observing it or a descendant.', 'Thinking that observing a common effect keeps its causes independent: it makes them dependent ("explaining away").', 'O(n²)', 'O(n²)', DSEP_CODE),
};

const f = (...ids: BnId[]) => ids as readonly string[];
const ALARM = 'Burglary: 0.001\nEarthquake: 0.002\nAlarm | Burglary Earthquake: 0.95 0.94 0.29 0.001\nJohnCalls | Alarm: 0.90 0.05\nMaryCalls | Alarm: 0.70 0.01';
const SPRINKLER = 'Cloudy: 0.5\nSprinkler | Cloudy: 0.1 0.5\nRain | Cloudy: 0.8 0.2\nWetGrass | Sprinkler Rain: 0.99 0.9 0.9 0';
export const CONFIG: PageConfig<BnId> = {
  title: 'Bayesian network',
  intro: 'Describe a network of true/false variables, then query it by enumeration or test which variables are independent (d-separation).',
  ids: IDS, algorithms: ALGORITHMS,
  fields: [
    { key: 'net', label: 'Network', hint: 'one node per line: Name: p  or  Name | Parent1 Parent2: p for TT, TF, FT, FF', initial: ALARM, multiline: true, rows: 6, for: f('enumeration', 'dsep') },
    { key: 'query', label: 'Query variable', initial: 'Burglary', for: f('enumeration') },
    { key: 'evidence', label: 'Evidence', hint: 'like JohnCalls=T, MaryCalls=F; blank for none', initial: 'JohnCalls=T, MaryCalls=T', for: f('enumeration') },
    { key: 'dx', label: 'Variable X', initial: 'Burglary', for: f('dsep') },
    { key: 'dy', label: 'Variable Y', initial: 'Earthquake', for: f('dsep') },
    { key: 'dz', label: 'Given Z', hint: 'names separated by commas; blank for none', initial: '', for: f('dsep') },
  ],
  examples: [
    { label: 'Burglar alarm', id: 'enumeration', patch: { net: ALARM, query: 'Burglary', evidence: 'JohnCalls=T, MaryCalls=T' } },
    { label: 'Wet grass', id: 'enumeration', patch: { net: SPRINKLER, query: 'Rain', evidence: 'WetGrass=T' } },
    { label: 'No evidence', id: 'enumeration', patch: { net: ALARM, query: 'Alarm', evidence: '' } },
    { label: 'Causes independent', id: 'dsep', patch: { net: ALARM, dx: 'Burglary', dy: 'Earthquake', dz: '' } },
    { label: 'Explaining away', id: 'dsep', patch: { net: ALARM, dx: 'Burglary', dy: 'Earthquake', dz: 'Alarm' } },
    { label: 'Chain blocked', id: 'dsep', patch: { net: ALARM, dx: 'Burglary', dy: 'JohnCalls', dz: 'Alarm' } },
  ],
  run(id, v) {
    const vals = { net: '', query: '', evidence: '', dx: '', dy: '', dz: '', ...v };
    return id === 'enumeration' ? traceEnumeration(vals) : traceDsep(vals);
  },
};
