import type { Snippet } from './snippets';

export type Level = 'plain' | 'code' | 'decoys';
export interface Card { id: string; code: string; plain: string; why: string; decoy: boolean }

/** Small seeded random numbers, so a shuffle can be repeated and tested. */
export function rng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const r = rng(seed), a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const correctCards = (s: Snippet): Card[] => s.body.map((b, i) => ({ id: `l${i}`, code: b.code, plain: b.plain, why: b.why, decoy: false }));

/** The cards in a shuffled order that is never the answer itself. */
export function makeBoard(s: Snippet, level: Level, seed: number): Card[] {
  const real = correctCards(s);
  const decoys: Card[] = level === 'decoys' ? s.decoys.map((d, i) => ({ id: `d${i}`, code: d.code, plain: d.plain, why: d.whyNot, decoy: true })) : [];
  const all = [...real, ...decoys];
  for (let k = 0; k < 20; k++) {
    const out = shuffle(all, seed + k * 7919);
    if (out.some((c, i) => c.code !== real[i]?.code)) return out;
  }
  return [...all].reverse();
}

export interface RowResult { card: Card; ok: boolean; message: string }
export interface Verdict { solved: boolean; rows: RowResult[]; spareOk: RowResult[]; wrongCount: number; summary: string }

/** Compare the learner's order with the real one. Lines with identical text count as the same line. */
export function check(s: Snippet, used: readonly Card[], spare: readonly Card[]): Verdict {
  const want = correctCards(s);
  const rows: RowResult[] = used.map((card, i) => {
    const ok = want[i]?.code === card.code && !card.decoy;
    if (ok) return { card, ok, message: card.why };
    if (card.decoy) return { card, ok, message: `This line does not belong. ${card.why}` };
    const at = want.findIndex((w, k) => w.code === card.code && used[k]?.code !== w.code);
    const pos = at >= 0 ? at + 1 : want.findIndex((w) => w.code === card.code) + 1;
    return { card, ok, message: `Not here. This line goes in place ${pos}. ${card.why}` };
  });
  const spareOk: RowResult[] = spare.map((card) => (card.decoy
    ? { card, ok: true, message: `Right to leave out. ${card.why}` }
    : { card, ok: false, message: `This line is needed. ${card.why}` }));
  const missing = want.length - used.filter((c) => !c.decoy).length;
  const wrongCount = rows.filter((r) => !r.ok).length + spareOk.filter((r) => !r.ok).length;
  const solved = wrongCount === 0 && used.length === want.length;
  const summary = solved ? 'Correct. Every line is in the right place.'
    : `${rows.filter((r) => r.ok).length} of ${want.length} lines are in the right place${missing > 0 && spare.some((c) => !c.decoy) ? `, and ${missing} needed line${missing === 1 ? ' is' : 's are'} left out` : ''}.`;
  return { solved, rows, spareOk, wrongCount, summary };
}
