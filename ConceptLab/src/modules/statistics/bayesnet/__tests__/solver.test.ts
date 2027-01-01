import { describe, expect, it } from 'vitest';
import { ALGORITHMS, CODE, CONFIG, IDS, LINES, dSeparation, enumerate, jointProb, parseNetwork, traceDsep, traceEnumeration, type BNode } from '../solver';
import type { VizTrace } from '../../shared/viz';

const close = (a: number, b: number, t = 1e-9) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(t * Math.max(1, Math.abs(b)));
const ALARM = 'Burglary: 0.001\nEarthquake: 0.002\nAlarm | Burglary Earthquake: 0.95 0.94 0.29 0.001\nJohnCalls | Alarm: 0.90 0.05\nMaryCalls | Alarm: 0.70 0.01';
const E = (o: Record<string, string>) => ({ net: ALARM, query: 'Burglary', evidence: 'JohnCalls=T, MaryCalls=T', dx: '', dy: '', dz: '', ...o });
let seed = 77;
const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed >>> 8) / 16777216 * n); };
const bit = (m: number, i: number) => (m >> i) & 1;

/** A random acyclic network: node i may only have parents with smaller numbers; CPT entries are kept away from 0 and 1. */
function randomNet(n: number): BNode[] {
  return Array.from({ length: n }, (_, i) => {
    const pool = Array.from({ length: i }, (_, k) => k).sort(() => rnd(3) - 1).slice(0, Math.min(i, rnd(3)));
    return { name: `N${i}`, parents: pool, cpt: Array.from({ length: 2 ** pool.length }, () => 0.1 + rnd(81) / 100) };
  });
}
const text = (net: BNode[]) => net.map((nd) => `${nd.name}${nd.parents.length ? ` | ${nd.parents.map((p) => net[p].name).join(' ')}` : ''}: ${nd.cpt.join(' ')}`).join('\n');

describe('network parsing', () => {
  it('reads the alarm network', () => {
    const net = parseNetwork(ALARM);
    expect(net.map((n) => n.name)).toEqual(['Burglary', 'Earthquake', 'Alarm', 'JohnCalls', 'MaryCalls']); expect(net[2].parents).toEqual([0, 1]); expect(net[2].cpt).toEqual([0.95, 0.94, 0.29, 0.001]);
  });
  it('the joint probabilities of a network add to 1 (100 random)', () => {
    for (let c = 0; c < 100; c++) { const net = randomNet(2 + rnd(5)); let t = 0; for (let m = 0; m < 1 << net.length; m++) t += jointProb(net, m); close(t, 1, 1e-12); }
  });
  it('explains mistakes', () => {
    const bad = (t: string, msg: string) => expect(() => parseNetwork(t), msg).toThrow(msg);
    bad('A: 0.5', '2 to 6'); bad('A: 0.5\nB 0.5', 'colon'); bad('A: 0.5\nA: 0.2', 'same name'); bad('A: 0.5\nB | C: 0.1 0.2', 'not a node'); bad('A: 0.5\nB | A: 0.1', '2 probabilities');
    bad('A: 0.5\nB | A: 0.1 1.2', '0 to 1'); bad('A | B: 0.1 0.2\nB | A: 0.1 0.2', 'cycle'); bad('A | A: 0.1 0.2\nB: 0.5', 'own parent'); bad('1A: 0.5\nB: 0.5', 'valid name');
  });
});

describe('query by enumeration', () => {
  it('burglar alarm: P(Burglary | John and Mary call) = 0.2842', () => {
    const r = traceEnumeration(E({})).result.values; close(r.p, 0.284171835, 1e-7); close(r.p + r.pFalse, 1);
  });
  it('wet grass: P(Rain | WetGrass) = 0.7079', () => {
    const net = 'Cloudy: 0.5\nSprinkler | Cloudy: 0.1 0.5\nRain | Cloudy: 0.8 0.2\nWetGrass | Sprinkler Rain: 0.99 0.9 0.9 0';
    close(traceEnumeration(E({ net, query: 'Rain', evidence: 'WetGrass=T' })).result.values.p, 0.7079276773, 1e-7);
  });
  it('no evidence gives the marginal; evidence is read as T or F in any case', () => {
    const m = traceEnumeration(E({ query: 'Alarm', evidence: '' })).result.values; close(m.p, 0.001 * 0.002 * 0.95 + 0.001 * 0.998 * 0.94 + 0.999 * 0.002 * 0.29 + 0.999 * 0.998 * 0.001, 1e-9);
    close(traceEnumeration(E({ evidence: 'JohnCalls=true, MaryCalls=1' })).result.values.p, 0.284171835, 1e-7);
  });
  it('matches Bayes rule computed from scratch (200 random networks)', () => {
    for (let c = 0; c < 200; c++) {
      const net = randomNet(2 + rnd(5)), n = net.length, q = rnd(n), e = (q + 1 + rnd(n - 1)) % n, val = rnd(2);
      const num = enumerate(net, q, 1 << e, val << e);
      let pe = 0, pqe = 0;
      for (let m = 0; m < 1 << n; m++) if (bit(m, e) === val) { const j = jointProb(net, m); pe += j; if (bit(m, q)) pqe += j; }
      const r = traceEnumeration(E({ net: text(net), query: net[q].name, evidence: `${net[e].name}=${val ? 'T' : 'F'}` })).result.values;
      close(r.p, pqe / pe, 1e-9); close(r.evidence, pe, 1e-9); close(num.pTrue / (num.pTrue + num.pFalse), r.p, 1e-12);
    }
  });
  it('explains bad input and impossible evidence', () => {
    expect(() => traceEnumeration(E({ query: 'Nope' }))).toThrow('not a node'); expect(() => traceEnumeration(E({ evidence: 'Burglary=T' }))).toThrow('cannot also'); expect(() => traceEnumeration(E({ evidence: 'JohnCalls T' }))).toThrow('Name=T');
    expect(() => traceEnumeration(E({ net: 'A: 0\nB | A: 0.5 0.5', query: 'B', evidence: 'A=T' }))).toThrow('impossible'); expect(() => traceEnumeration(E({ evidence: 'JohnCalls=T, JohnCalls=F' }))).toThrow('twice');
  });
});

describe('d-separation', () => {
  const D = (dx: string, dy: string, dz: string) => traceDsep(E({ dx, dy, dz })).result.values.separated;
  it('chain, fork and collider rules on the alarm network', () => {
    expect(D('Burglary', 'Earthquake', '')).toBe(1);        // collider, closed
    expect(D('Burglary', 'Earthquake', 'Alarm')).toBe(0);   // collider observed, open
    expect(D('Burglary', 'Earthquake', 'MaryCalls')).toBe(0); // a descendant of the collider
    expect(D('Burglary', 'JohnCalls', '')).toBe(0);         // chain, open
    expect(D('Burglary', 'JohnCalls', 'Alarm')).toBe(1);    // chain, blocked
    expect(D('JohnCalls', 'MaryCalls', '')).toBe(0);        // fork, open
    expect(D('JohnCalls', 'MaryCalls', 'Alarm')).toBe(1);   // fork, blocked
  });
  it('d-separation implies numeric independence, d-connection gives dependence (150 random)', () => {
    let sep = 0, con = 0;
    for (let c = 0; c < 150; c++) {
      const net = randomNet(3 + rnd(3)), n = net.length, x = rnd(n), y = (x + 1 + rnd(n - 1)) % n;
      let z = 0;
      for (let i = 0; i < n; i++) if (i !== x && i !== y && rnd(3) === 0) z |= 1 << i;
      const r = dSeparation(net.map((nd) => nd.parents), x, y, z);
      // largest gap |P(x,y|z) - P(x|z)P(y|z)| over every setting of z
      let gap = 0;
      for (let zv = 0; zv < 1 << n; zv++) {
        if ((zv & ~z) !== 0) continue;
        let pz = 0, pxz = 0, pyz = 0, pxy = 0;
        for (let m = 0; m < 1 << n; m++) {
          if ((m & z) !== zv) continue;
          const j = jointProb(net, m); pz += j; if (bit(m, x)) pxz += j; if (bit(m, y)) pyz += j; if (bit(m, x) && bit(m, y)) pxy += j;
        }
        gap = Math.max(gap, Math.abs(pxy / pz - (pxz / pz) * (pyz / pz)));
      }
      if (r.separated) { sep++; expect(gap, `${text(net)} ${x} ${y} ${z}`).toBeLessThan(1e-12); } else { con++; expect(gap, `${text(net)} ${x} ${y} ${z}`).toBeGreaterThan(1e-9); }
    }
    expect(sep).toBeGreaterThan(10); expect(con).toBeGreaterThan(10);
  });
  it('explains bad input', () => {
    expect(() => D('Burglary', 'Burglary', '')).toThrow('different'); expect(() => D('Burglary', 'Nope', '')).toThrow('not a node'); expect(() => D('Burglary', 'Earthquake', 'Burglary')).toThrow('cannot also be given');
  });
});

describe('listings and examples', () => {
  it('lines exist, are short and every named line is used', () => {
    const runs: Record<string, VizTrace[]> = { enumeration: [traceEnumeration(E({}))], dsep: [traceDsep(E({ dx: 'Burglary', dy: 'Earthquake', dz: 'Alarm' }))] };
    for (const id of IDS) {
      expect(ALGORITHMS[id].code).toBe(CODE[id]);
      for (const l of CODE[id]) expect(l.length, `${id}: ${l}`).toBeLessThanOrEqual(66);
      const used = new Set(runs[id].flatMap((t) => t.steps.map((s) => s.line)));
      for (const [name, n] of Object.entries(LINES[id])) { expect(CODE[id][n - 1].trim(), `${id}.${name}`).not.toBe(''); expect(used.has(n), `${id}.${name}`).toBe(true); }
    }
  });
  it('every example runs', () => {
    for (const e of CONFIG.examples) expect(() => CONFIG.run(e.id, { ...Object.fromEntries(CONFIG.fields.map((f) => [f.key, f.initial])), ...e.patch }), e.label).not.toThrow();
  });
});
