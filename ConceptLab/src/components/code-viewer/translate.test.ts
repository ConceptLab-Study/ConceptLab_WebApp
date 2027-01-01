import { describe, expect, it } from 'vitest';
import { translate } from './translate';

const BUBBLE = [
  'void bubbleSort(vector<int>& a) {',
  '    int n = a.size();',
  '    for (int i = 0; i < n - 1; i++) {',
  '        for (int j = 0; j < n - 1 - i; j++) {',
  '            if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);',
  '        }',
  '    }',
  '}',
];

describe('Python view', () => {
  it('turns a C++ function into Python and keeps the highlight on the same logic', () => {
    const t = translate(BUBBLE, 'python');
    expect(t.ok).toBe(true);
    expect(t.lines.map((l) => l.text)).toEqual([
      'def bubbleSort(a):',
      '    n = len(a)',
      '    for i in range(0, n - 1):',
      '        for j in range(0, n - 1 - i):',
      '            if a[j] > a[j + 1]:',
      '                a[j], a[j + 1] = a[j + 1], a[j]',
    ]);
    // C++ line 5 (the swap) is the highlighted Python swap, and the closing braces have no Python line.
    expect(t.lines.filter((l) => l.origs.includes(5)).map((l) => l.text.trim())).toContain('a[j], a[j + 1] = a[j + 1], a[j]');
    expect(t.lines.some((l) => l.origs.includes(6) || l.origs.includes(7))).toBe(false);
  });

  it('uses floor division for whole-number variables and keeps decimals for doubles', () => {
    const t = translate(['int mid(int lo, int hi) {', '    int m = lo + (hi - lo) / 2;', '    double h = (lo + hi) / 2.0;', '    return m;', '}'], 'python');
    expect(t.lines.map((l) => l.text)).toContain('    m = lo + (hi - lo) // 2');
    expect(t.lines.map((l) => l.text)).toContain('    h = (lo + hi) / 2.0');
  });

  it('wraps a vector size in brackets so it multiplies the whole count', () => {
    const t = translate(['int f(int W) {', '    vector<int> dp(W + 1, 0);', '    return dp[W];', '}'], 'python');
    expect(t.lines[1].text).toBe('    dp = [0] * (W + 1)');
  });

  it('does not rewrite a conditional increment (it would be wrong), so it says unavailable', () => {
    const t = translate(['void m(vector<int>& a, vector<int>& l, vector<int>& r, int i, int j, int k) {', '    a[k] = l[i] <= r[j] ? l[i++] : r[j++];', '}'], 'python');
    expect(t.ok).toBe(false);
  });

  it('says unavailable for code it cannot translate faithfully', () => {
    expect(translate(['struct P { int x; P(int v) : x(v) {} };', 'int f() { return 1; }'], 'python').ok).toBe(false);
    expect(translate(['void f() {', '    auto go = [&](int to) {', '        total += to;', '    };', '}'], 'python').ok).toBe(true); // a lambda that only updates a variable
  });

  it('keeps pointers and structs working as classes', () => {
    const t = translate(['struct Node { int val; Node* next; };', '', 'Node* push(Node* head, int v) {', '    Node* n = new Node{v, head};', '    return n;', '}'], 'python');
    expect(t.ok).toBe(true);
    expect(t.lines.map((l) => l.text.trim())).toContain('n = Node(v, head)');
    expect(t.lines[0].text).toBe('class Node:');
  });
});

describe('Pseudocode view', () => {
  it('reads like a textbook', () => {
    const t = translate(BUBBLE, 'pseudo');
    expect(t.ok).toBe(true);
    const text = t.lines.map((l) => l.text);
    expect(text).toContain('    n ← length(a)');
    expect(text).toContain('    for i ← 0 to n − 2 do');
    expect(text).toContain('        for j ← 0 to n − 1 − i − 1 do');
    expect(text).toContain('                swap a[j] and a[j + 1]');
    expect(text.join('\n')).not.toMatch(/[;{}]/);
  });
});

describe('every listing in the app', () => {
  const mods = import.meta.glob('../../modules/**/solver.ts', { eager: true }) as Record<string, Record<string, unknown>>;
  const listings: { name: string; code: string[] }[] = [];
  const looksLikeCode = (v: unknown): v is string[] => Array.isArray(v) && v.length > 2 && v.every((x) => typeof x === 'string') && v.some((x) => /[;{}]/.test(x));
  const walk = (name: string, v: unknown, depth: number) => {
    if (depth > 4 || v === null || typeof v !== 'object') return;
    if (looksLikeCode(v)) { listings.push({ name, code: v }); return; }
    if (Array.isArray(v)) return;
    Object.entries(v as object).forEach(([k, x]) => walk(`${name}.${k}`, x, depth + 1));
  };
  Object.entries(mods).forEach(([file, m]) => Object.entries(m).forEach(([k, v]) => walk(`${file}:${k}`, v, 0)));

  it('finds the listings', () => expect(listings.length).toBeGreaterThan(300));

  it('translates all of them to pseudocode and Python without crashing, and the Python never keeps C++ punctuation', () => {
    let python = 0;
    for (const { name, code } of listings) {
      const ps = translate(code, 'pseudo');
      expect(ps.lines.length, `${name} pseudocode`).toBeGreaterThan(0);
      const py = translate(code, 'python');
      if (!py.ok) continue;
      python++;
      const text = py.lines.map((l) => l.text.replace(/#.*$/, '')).join('\n');
      expect(text, `${name} python has no braces or semicolons`).not.toMatch(/[{};]|->|&&|\|\||::/);
      expect(text, `${name} python has no iterator leftovers`).not.toMatch(/\.(begin|end)\(/);
    }
    // At least half of all listings (and nearly every algorithm page) have a Python view.
    expect(python).toBeGreaterThan(listings.length * 0.5);
  });
});
