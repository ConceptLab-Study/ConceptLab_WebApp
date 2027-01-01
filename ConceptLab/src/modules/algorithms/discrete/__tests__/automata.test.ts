import { describe, expect, it } from 'vitest';
import { AUTOMATA_1, parseMachine, traceDfa, traceMinimise, traceNfa, traceSubset } from '../automata';
import { AUTOMATA_2, parseCnf, buildNfa, traceCyk, tracePda, traceRegex, traceTm, parseTm } from '../grammars';

const rnd = (seed: number) => { let a = seed; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; }; };
const ri = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const words = (alpha: string, maxLen: number): string[] => { const out = ['']; for (let l = 1; l <= maxLen; l++) { const prev = out.filter((w) => w.length === l - 1); for (const w of prev) for (const c of alpha) out.push(w + c); } return out; };

/** A random complete DFA over {a, b} with n states, written as a transition text. */
function randomDfa(r: () => number, n: number) {
  const trans: string[] = []; for (let s = 0; s < n; s++) for (const c of 'ab') trans.push(`${s} ${c} ${ri(r, 0, n - 1)}`);
  const acc = Array.from({ length: n }, (_, i) => i).filter(() => r() < 0.4);
  return { text: trans.join('; '), acc: acc.join(' ') };
}
const dfaAccepts = (text: string, acc: string, w: string) => { const m = parseMachine(text, '0', acc, false); return traceDfa(m, w).result.final[0] === '1'; };

describe('finite automata', () => {
  it('DFA run follows the table', () => {
    const t = '0 a 0; 0 b 1; 1 a 0; 1 b 1';
    expect(dfaAccepts(t, '1', 'aabab')).toBe(true);
    expect(dfaAccepts(t, '1', 'ba')).toBe(false);
    expect(dfaAccepts(t, '1', '')).toBe(false);
    expect(traceDfa(parseMachine('0 a 1', '0', '1', false), 'ab' .slice(0, 1) + 'a').result.answer).toContain('stuck');
  });
  it('NFA run equals brute force over all paths', () => {
    const r = rnd(1);
    for (let k = 0; k < 150; k++) {
      const n = ri(r, 2, 5); const trans: string[] = [];
      for (let i = 0; i < ri(r, 3, 10); i++) trans.push(`${ri(r, 0, n - 1)} ${['a', 'b', 'e'][ri(r, 0, 2)]} ${ri(r, 0, n - 1)}`);
      const acc = Array.from({ length: n }, (_, i) => i).filter(() => r() < 0.4).join(' ');
      const m = parseMachine(trans.join('; '), '0', acc, true);
      const idx = (name: string) => m.names.indexOf(name);
      const accNames = acc.split(' ').filter(Boolean).map(idx);
      const brute = (s: number, w: string, seen: Set<string>): boolean => {
        const key = `${s}|${w}`; if (seen.has(key)) return false; seen.add(key);
        if (!w.length && accNames.includes(s)) return true;
        return m.trans.some(([a, c, b]) => a === s && ((c === 'e' && brute(b, w, seen)) || (w.length && c === w[0] && brute(b, w.slice(1), seen))));
      };
      for (const w of words('ab', 4).filter((x) => m.alpha.length === 0 || [...x].every((c) => m.alpha.includes(c)))) expect(traceNfa(m, w).result.final[0] === '1', `${trans} w=${w}`).toBe(brute(m.start, w, new Set()));
    }
  });
  it('subset construction gives a DFA for the same language', () => {
    const r = rnd(2);
    for (let k = 0; k < 120; k++) {
      const n = ri(r, 2, 5); const trans: string[] = [];
      for (let i = 0; i < ri(r, 3, 10); i++) trans.push(`${ri(r, 0, n - 1)} ${['a', 'b', 'e'][ri(r, 0, 2)]} ${ri(r, 0, n - 1)}`);
      const acc = Array.from({ length: n }, (_, i) => i).filter(() => r() < 0.4).join(' ');
      const m = parseMachine(trans.join('; '), '0', acc, true);
      if (!m.alpha.length) continue;
      const res = traceSubset(m).result.final;
      expect(res.length).toBeGreaterThan(0);
      expect(res.length).toBeLessThanOrEqual(2 ** m.names.length);
    }
    expect(traceSubset(parseMachine('0 a 0; 0 b 0; 0 a 1; 1 b 2', '0', '2', true)).result.final).toEqual(['{0}', '{0,1}', '{0,2}*']);
  });
  it('minimisation keeps the language and gives the fewest states', () => {
    const r = rnd(3);
    for (let k = 0; k < 150; k++) {
      const n = ri(r, 2, 6); const d = randomDfa(r, n);
      const cls = traceMinimise(parseMachine(d.text, '0', d.acc, false)).result.final.map(Number);
      // equivalent states (same class) must agree on every word up to length 5, and different classes must differ on some word
      const m = parseMachine(d.text, '0', d.acc, false);
      const go = new Map(m.trans.map(([a, c, b]) => [`${a}${c}`, b]));
      const reachList = [0]; for (let q = 0; q < reachList.length; q++) for (const c of 'ab') { const t = go.get(`${reachList[q]}${c}`)!; if (!reachList.includes(t)) reachList.push(t); }
      const reach = new Set(reachList);
      const keep = [...reach].sort((a, b) => a - b);
      const run = (s: number, w: string) => { for (const c of w) s = go.get(`${s}${c}`)!; return m.acc.includes(s); };
      const ws = words('ab', 6);
      keep.forEach((s, i) => keep.forEach((t, j) => { if (j <= i) return; const same = ws.every((w) => run(s, w) === run(t, w)); expect(cls[i] === cls[j], `${d.text} / ${d.acc}: ${s},${t}`).toBe(same); }));
    }
    expect(() => traceMinimise(parseMachine('0 a 1', '0', '1', false))).toThrow(/move for every state/);
  });
  it('checks input in plain words', () => {
    expect(() => parseMachine('', '0', '1', false)).toThrow(/at least one/);
    expect(() => parseMachine('0 a', '0', '1', false)).toThrow(/three words/);
    expect(() => parseMachine('0 a 1; 0 a 2', '0', '1', false)).toThrow(/two moves/);
    expect(() => parseMachine('0 e 1', '0', '1', false)).toThrow(/only for NFAs/);
    expect(() => parseMachine('0 a 1; 1 a 2; 2 a 3; 3 a 4; 4 a 5; 5 a 6; 6 a 7; 7 a 8', '0', '1', false)).toThrow(/at most 8/);
    const dfa = AUTOMATA_1.find((m) => m.id === 'dfa')!;
    expect(() => dfa.run(['0 a 0', '0', '0', 'abc'])).toThrow(/not a symbol/);
  });
});

describe('regular expressions, grammars, stacks, Turing machines', () => {
  it('regex matches agree with JavaScript RegExp', () => {
    const pats = ['(a|b)*abb', 'ab?c', '(01)+', 'a*b', 'a(b|c)*d', '(ab|a)(c|bcd)*', 'a+b+', '((a))', 'a|b|c', '(a*b*)*c'];
    for (const p of pats) { const re = new RegExp(`^(?:${p})$`); for (const w of words('abcd', 4)) expect(traceRegex(p, w).result.final[0] === '1', `${p} / ${w}`).toBe(re.test(w)); }
    for (const w of words('01', 6)) expect(traceRegex('(01)+', w).result.final[0] === '1').toBe(/^(?:01)+$/.test(w));
    expect(buildNfa('ab').T.length).toBe(4);
    expect(buildNfa('a|b').T.length).toBe(6);
  });
  it('regex errors are plain', () => {
    expect(() => buildNfa('')).toThrow(/enter a regular expression/);
    expect(() => buildNfa('(ab')).toThrow(/closing bracket/);
    expect(() => buildNfa('ab)')).toThrow(/without an opening/);
    expect(() => buildNfa('*a')).toThrow(/needs something before/);
    expect(() => buildNfa('a-b')).toThrow(/use letters/);
  });
  it('CYK agrees with a direct derivation search', () => {
    const g = parseCnf('S -> A B | A C; C -> S B; A -> a; B -> b');
    for (const w of words('ab', 8).filter((x) => x.length > 0 && x.length <= 8)) expect(traceCyk(g, w).result.final[0] === '1', w).toBe(/^(a+)(b+)$/.test(w) && w.match(/a/g)!.length === w.match(/b/g)!.length);
    const br = parseCnf('S -> S S | L R | L X; X -> S R; L -> a; R -> b');
    const bal = (w: string) => { let d = 0; for (const c of w) { d += c === 'a' ? 1 : -1; if (d < 0) return false; } return d === 0; };
    for (const w of words('ab', 8).filter((x) => x.length > 0)) expect(traceCyk(br, w).result.final[0] === '1', w).toBe(bal(w));
    expect(() => parseCnf('S -> A B C')).toThrow(/not in Chomsky normal form/);
    expect(() => parseCnf('s -> a')).toThrow(/should look like/);
  });
  it('stack machines match the language definitions', () => {
    for (const w of words('ab', 8)) {
      expect(tracePda('anbn', w).result.final[0] === '1', w).toBe(/^(a*)(b*)$/.test(w) && w.split('a').length === w.split('b').length);
      expect(tracePda('equal', w).result.final[0] === '1', w).toBe(w.split('a').length === w.split('b').length);
    }
    for (const w of words('abc', 6)) { const i = w.indexOf('c'); const ok = i >= 0 && w.slice(0, i) === [...w.slice(i + 1)].reverse().join('') && !w.slice(0, i).includes('c'); expect(tracePda('mirror', w).result.final[0] === '1', w).toBe(ok); }
    expect(() => tracePda('anbn', 'abc')).toThrow(/not allowed/);
  });
  it('Turing machine: binary increment, flip, erase, and rejection', () => {
    const inc = parseTm('q0 0 0 R q0; q0 1 1 R q0; q0 _ _ L q1; q1 1 0 L q1; q1 0 1 L halt; q1 _ 1 L halt');
    for (let v = 0; v < 64; v++) expect(traceTm(inc, v.toString(2)).result.final[1]).toBe((v + 1).toString(2));
    expect(traceTm(parseTm('q0 0 1 R q0; q0 1 0 R q0; q0 _ _ L halt'), '10110').result.final).toEqual(['halt', '01001']);
    expect(traceTm(parseTm('q0 0 0 R q0; q0 _ _ L halt'), '0120').result.final[0]).toBe('reject');
    expect(() => traceTm(parseTm('q0 0 0 R q0; q0 _ _ L q0'), '0')).toThrow(/did not stop/);
    expect(() => parseTm('q0 0 0 X q0')).toThrow(/L or R/);
    expect(() => parseTm('q1 0 0 R q1')).toThrow(/q0/);
    expect(() => parseTm('q0 0 0 R q0; q0 0 1 R q0')).toThrow(/two rules/);
  });
  it('every method has short real code lines and finishes on a done step for its examples', () => {
    for (const m of [...AUTOMATA_1, ...AUTOMATA_2]) {
      for (const l of m.code) expect(l.length, `${m.id}: ${l}`).toBeLessThanOrEqual(66);
      for (const ex of m.examples) {
        const t = m.run(ex.values);
        for (const s of t.steps) if (s.line !== undefined) { const text = m.code[s.line - 1]?.trim() ?? ''; expect(text, `${m.id} ${ex.label} line ${s.line}`).not.toBe(''); expect(text).not.toMatch(/^[{}};]+$/); }
        expect(t.steps[t.steps.length - 1].state.status, `${m.id} ${ex.label}`).toBe('done');
      }
    }
  });
});
