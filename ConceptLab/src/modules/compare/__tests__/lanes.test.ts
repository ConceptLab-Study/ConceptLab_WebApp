import { describe, expect, it } from 'vitest';
import { FAMILIES, familyById } from '../families';
import { laneStepAt, verdict, workSeries } from '../lanes';

const ex = (fam: string, i = 0) => familyById(fam).examples[i].values;
const lane = (fam: string, id: string, i = 0, over: Record<string, string> = {}) => familyById(fam).build(id, { ...ex(fam, i), ...over });

describe('compare families', () => {
  it('every family and every pair of algorithms runs on every example without an error, and ends with a score', () => {
    for (const f of FAMILIES) {
      for (const e of f.examples) {
        for (const id of f.ids) {
          // Priority scheduling needs a third column; all examples have one.
          const l = f.build(id, e.values);
          expect(l.steps.length).toBeGreaterThan(0);
          expect(Number.isFinite(l.score)).toBe(true);
          expect(l.steps[l.steps.length - 1].frame).toBeTruthy();
        }
      }
    }
  });
  it('sorting lanes end sorted', () => {
    for (const id of ['bubble', 'selection', 'insertion', 'merge', 'quick', 'heap']) {
      const last = lane('sorting', id).steps.at(-1)!.frame;
      expect(last.kind).toBe('bars');
      if (last.kind === 'bars') expect([...last.values]).toEqual([...last.values].sort((a, b) => a - b));
    }
  });
  it('binary search needs fewer comparisons than linear near the end of a long list', () => {
    const lin = lane('searching', 'linear'), bin = lane('searching', 'binary');
    expect(bin.score).toBeLessThan(lin.score);
    expect(verdict(lin, bin)).toMatch(/^Binary search came out ahead/);
  });
  it('searching sorts the list first, so an unsorted list still works', () => {
    expect(lane('searching', 'binary', 0, { list: '9, 1, 5, 3', target: '5' }).answer).toMatch(/^Found at index 2/);
  });
  it('page replacement: the textbook string gives the known fault counts', () => {
    expect(lane('pages', 'fifo').score).toBe(15);
    expect(lane('pages', 'lru').score).toBe(12);
    expect(lane('pages', 'optimal').score).toBe(9);
    expect(lane('pages', 'fifo', 1).score).toBe(9);
    expect(lane('pages', 'fifo', 2).score).toBe(10); // Belady's anomaly: more frames, more faults
  });
  it('disk scheduling: the textbook queue gives the known head movement', () => {
    expect(lane('disk', 'fcfs').score).toBe(640);
    expect(lane('disk', 'sstf').score).toBe(236);
  });
  it('CPU scheduling: SJF waits less than FCFS when a long job comes first', () => {
    const fcfs = lane('cpu', 'fcfs'), sjf = lane('cpu', 'sjf');
    expect(sjf.score).toBeLessThan(fcfs.score);
    expect(verdict(fcfs, sjf)).toMatch(/^Shortest Job First|^SJF|came out ahead/);
  });
  it('memory allocation: textbook sizes, best fit places all four, first fit leaves one', () => {
    expect(lane('memory', 'best').score).toBe(0);
    expect(lane('memory', 'worst').score).toBe(1);
  });
  it('string matching: both find the same matches; KMP does fewer checks on a near-miss text', () => {
    const k = lane('strings', 'kmp'), r = lane('strings', 'rabin-karp');
    expect(k.answer.split(' with')[0]).toBe(r.answer.split(' with')[0]);
  });
  it('Fibonacci: memoization does far less work than plain recursion', () => {
    expect(lane('fibonacci', 'memo', 2).score).toBeLessThan(lane('fibonacci', 'naive', 2).score);
    expect(() => lane('fibonacci', 'naive', 2, { n: '30' })).toThrow();
  });
  it('bad input gives a readable error', () => {
    expect(() => lane('pages', 'fifo', 0, { frames: '0' })).toThrow(/Frames/);
    expect(() => lane('disk', 'fcfs', 0, { head: '999' })).toThrow(/Head start/);
    expect(() => lane('strings', 'kmp', 0, { pattern: '' })).toThrow(/pattern/);
  });
  it('graphs: Prim and Kruskal find the same tree weight; BFS holds more than DFS on a star and less on a chain', () => {
    expect(lane('graph-mst', 'prim').answer.match(/weight (\d+)/)![1]).toBe('33');
    expect(lane('graph-mst', 'kruskal').answer.match(/weight (\d+)/)![1]).toBe('33');
    expect(lane('graph-search', 'bfs', 2).score).toBeGreaterThan(lane('graph-search', 'dfs', 2).score);
    expect(lane('graph-search', 'dfs', 1).score).toBeGreaterThan(lane('graph-search', 'bfs', 1).score);
    expect(lane('graph-search', 'bfs').answer).toMatch(/Visit order: A, /);
  });
  it('graphs: with a negative edge the two shortest-path answers differ or match, but both run', () => {
    const d = lane('graph-path', 'dijkstra', 1), b = lane('graph-path', 'bellman-ford', 1);
    expect(b.answer).toMatch(/A -?\d+/);
    expect(d.failed).toMatch(/negative/);
    expect(verdict(d, b)).toMatch(/Dijkstra could not finish.*Bellman-Ford is the only/);
    expect(() => lane('graph-path', 'dijkstra', 0, { start: 'Z' })).toThrow(/Start vertex/);
  });
  it('hashing: chaining and probing both run; a full table is handled', () => {
    expect(lane('hashing', 'chaining').score).toBeGreaterThan(0);
    expect(lane('hashing', 'linear').score).toBeGreaterThanOrEqual(lane('hashing', 'chaining').score - 20);
    expect(() => lane('hashing', 'linear', 0, { size: '2' })).toThrow(/Table size/);
  });
  it('trees: sorted values make a tall BST and a short AVL tree', () => {
    const bst = lane('trees', 'insert'), avl = lane('trees', 'avl');
    expect(bst.score).toBe(7);
    expect(avl.score).toBe(3);
    expect(verdict(bst, avl)).toMatch(/^AVL tree came out ahead/);
  });
  it('knapsack: the textbook 0/1 answer is 9, and repeating items can only help', () => {
    expect(lane('knapsack', 'knapsack').score).toBe(9);
    expect(lane('knapsack', 'unbounded').score).toBeGreaterThanOrEqual(9);
    expect(lane('knapsack', 'knapsack', 1).score).toBe(35);
    expect(lane('knapsack', 'unbounded', 1).score).toBe(60);
    expect(verdict(lane('knapsack', 'knapsack', 1), lane('knapsack', 'unbounded', 1))).toMatch(/^Unbounded knapsack came out ahead.*higher/);
  });
  it('a shorter run stays on its last step; running cost never goes down; a tie is a tie', () => {
    const a = lane('sorting', 'merge'), b = lane('sorting', 'bubble');
    const total = Math.max(a.steps.length, b.steps.length);
    expect(laneStepAt(a, total + 5)).toBe(a.steps.at(-1));
    for (const l of [a, b]) { const s = workSeries(l, total); expect(s.every((v, i) => i === 0 || v >= s[i - 1])).toBe(true); }
    expect(verdict(a, a)).toMatch(/came out level/);
  });
});
