import { describe, expect, it } from 'vitest';
import { runProgram } from '../interpreter';

const out = (src: string) => runProgram(src);

describe('custom algorithm interpreter', () => {
  it('runs binary search written in C++', () => {
    const t = out(`
int binarySearch(vector<int>& a, int target) {
  int low = 0, high = a.size() - 1;
  while (low <= high) {
    int mid = (low + high) / 2;
    if (a[mid] == target) return mid;
    else if (a[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}
vector<int> a = {2, 5, 8, 12, 16, 23, 38};
int r = binarySearch(a, 23);
cout << r << endl;`);
    expect(t.error).toBeNull();
    expect(t.output.trim()).toBe('5');
    expect(t.steps.some((s) => s.action.startsWith('Call binarySearch'))).toBe(true);
    expect(t.steps.every((s) => s.line >= 1)).toBe(true);
  });

  it('truncates integer division but not double division', () => {
    const t = out('int a = 7 / 2; double b = 7 / 2.0; double c = 7; double d = c / 2; int e = -7 / 2; print(a, b, d, e);');
    expect(t.error).toBeNull();
    expect(t.output.trim()).toBe('3 3.5 3.5 -3');
  });

  it('runs JavaScript style code with real division', () => {
    const t = out('function avg(a) { let s = 0; for (const x of a) { s += x; } return s / a.length; }\nconsole.log(avg([1, 2, 4]));');
    expect(t.error).toBeNull();
    expect(t.output.trim()).toBe('2.33333');
  });

  it('bubble sort changes the array and marks changed cells', () => {
    const t = out(`int a[] = {5, 2, 9, 1};
int n = 4;
for (int i = 0; i < n - 1; i++)
  for (int j = 0; j < n - i - 1; j++)
    if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);
for (int x : a) cout << x << " ";`);
    expect(t.error).toBeNull();
    expect(t.output.trim()).toBe('1 2 5 9');
    expect(t.steps.some((s) => Object.keys(s.changedCells).length > 0)).toBe(true);
  });

  it('recursion keeps a call stack', () => {
    const t = out('int fact(int n) { if (n <= 1) return 1; return n * fact(n - 1); }\nint r = fact(5); print(r);');
    expect(t.error).toBeNull();
    expect(t.output.trim()).toBe('120');
    expect(Math.max(...t.steps.map((s) => s.frames.length))).toBe(6);
  });

  it('runs main() and reports its return value', () => {
    const t = out('int main() { int s = 0; for (int i = 1; i <= 4; i++) s += i; cout << s; return 0; }');
    expect(t.error).toBeNull();
    expect(t.output).toBe('10');
    expect(t.returned).toBe('0');
  });

  it('reports an out of range index with the line', () => {
    const t = out('int a[3] = {1,2,3};\nint x = a[3];');
    expect(t.error?.line).toBe(2);
    expect(t.error?.message).toMatch(/Index 3 is outside a/);
    expect(t.steps[t.steps.length - 1].isError).toBe(true);
  });

  it('reports division by zero, unknown names and syntax errors', () => {
    expect(out('int a = 5; int b = a / 0;').error?.message).toMatch(/Division by zero/);
    expect(out('int a = b + 1;').error?.message).toMatch(/"b"/);
    expect(out('int a = ;').error).not.toBeNull();
    expect(out('if (x { }').error?.line).toBe(1);
    expect(out('foo(1);').error?.message).toMatch(/not defined/);
  });

  it('stops infinite loops and runaway recursion safely', () => {
    const loop = out('int i = 0; while (true) { i++; }');
    expect(loop.truncated).toBe(true);
    expect(loop.steps.length).toBeLessThanOrEqual(2000);
    const rec = out('int f(int n) { return f(n + 1); }\nf(1);');
    expect(rec.error?.message).toMatch(/Too many nested calls/);
    const quiet = out('int i = 0; for (;;) { i = i + 1; }');
    expect(quiet.truncated || quiet.error !== null).toBe(true);
  });

  it('never evaluates code with eval and rejects odd characters', () => {
    expect(out('int a = @;').error?.message).toMatch(/not supported/);
    expect(out('int a = 1; eval("a=2");').error?.message).toMatch(/not defined/);
  });

  it('vectors, 2D arrays, strings and builtins', () => {
    const t = out(`vector<int> v; v.push_back(3); v.push_back(4);
vector<vector<int>> g(2, vector<int>(3, 0)); g[1][2] = 7;
string s = "ab"; s += "c";
cout << v.size() << " " << g[1][2] << " " << s << " " << max(3, 9) << " " << abs(-2);`);
    expect(t.error).toBeNull();
    expect(t.output).toBe('2 7 abc 9 2');
  });

  it('asks for a call when there is only a function', () => {
    const t = out('int f(int x) { return x; }');
    expect(t.error?.message).toMatch(/calls your function/);
  });

  it('pointer-like and unsupported features give friendly errors', () => {
    expect(out('int* p;').error?.message).toMatch(/Pointers/);
  });

  it('while with continue and break', () => {
    const t = out('int i = 0, s = 0; while (i < 10) { i++; if (i % 2 == 0) continue; if (i > 7) break; s += i; } print(s);');
    expect(t.output.trim()).toBe('16');
  });

  it('explains each step with the real numbers filled in, for beginners', () => {
    const t = out(`int f(int n) { if (n <= 1) return 1; return n * f(n - 1); }
int m = (0 + 7) / 2;
int x = 5;
x = x + 2;
int r = f(3);`);
    const text = t.steps.map((s) => s.explanation).join('\n');
    expect(text).toContain('m is set to (0 + 7) / 2 = 3 (whole-number division drops the fractional part)');
    expect(text).toContain('x gets the value 5 + 2 = 7 (it was 5)');
    expect(text).toContain('Is n <= 1? With the numbers filled in: 3 <= 1. This is false.');
    expect(text).toContain('The result is 2 * 1 = 2.');
    expect(text).toContain('pauses here and waits');
  });
  it('shows array cells with their values in a condition, not the whole array', () => {
    const t = out('int a[3] = {4, 9, 1}; int i = 1; if (a[i] > a[i + 1]) i = 0;');
    const e = t.steps.find((s) => s.action.startsWith('if'))!.explanation;
    expect(e).toContain('9 > 1');
    expect(e).not.toContain('[4, 9, 1]');
  });
});
