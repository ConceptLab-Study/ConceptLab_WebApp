import { describe, expect, it } from 'vitest';
import { runProgram } from '../algorithms/custom/interpreter';
import { programFor, SNIPPETS } from './snippets';

describe('practice snippets', () => {
  for (const s of SNIPPETS) {
    it(`${s.title}: every call runs and prints the expected answer`, () => {
      s.calls.forEach((c, i) => {
        const t = runProgram(programFor(s, i));
        expect(t.error, `${s.id} call ${i}`).toBeNull();
        expect(t.output.trim()).toBe(c.expect);
      });
    });
    it(`${s.title}: lines are phone-sized, no duplicates among decoys, decoys are not in the answer`, () => {
      for (const l of [...s.body.map((b) => b.code), ...s.decoys.map((d) => d.code)]) expect(l.length).toBeLessThanOrEqual(66);
      const real = new Set(s.body.map((b) => b.code));
      for (const d of s.decoys) expect(real.has(d.code), d.code).toBe(false);
      expect(s.decoys.length).toBeGreaterThanOrEqual(2);
    });
  }
  it('each decoy really changes the answer', () => {
    // swap the decoy in for the line it imitates (same indentation, same first word) and run: at least one call must differ or fail
    for (const s of SNIPPETS) for (const d of s.decoys) {
      const indent = d.code.match(/^ */)![0].length;
      const key = d.code.trim().split(/[ (=]/)[0];
      const idx = s.body.findIndex((b) => b.code.match(/^ */)![0].length === indent && b.code.trim().split(/[ (=]/)[0] === key);
      if (idx < 0) continue;
      let differs = false;
      s.calls.forEach((c, i) => {
        const body = s.body.map((b, k) => (k === idx ? d.code : b.code));
        const prog = `${[s.head, ...body, '}'].join('\n')}\n\n${c.code}`;
        const t = runProgram(prog);
        if (t.error || t.output.trim() !== c.expect || t.truncated) differs = true;
        void i;
      });
      expect(differs, `${s.id}: "${d.code.trim()}" replacing "${s.body[idx].code.trim()}" gives the right answer on every call`).toBe(true);
    }
  });
});
