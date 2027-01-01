import { runProgram, type CustomStep, type Plain } from '../algorithms/custom/interpreter';
import { rng, shuffle } from './reorder';
import { programFor, SNIPPETS, type Snippet } from './snippets';

export type Mode = 'next' | 'value';
export interface Question {
  mode: Mode;
  snippet: Snippet;
  call: number;
  /** index of the step that has just run; the question is about the step after it */
  at: number;
  /** Lines of the whole program, for showing and for the options. */
  lines: string[];
  steps: CustomStep[];
  prompt: string;
  options: { line: number; text: string }[];
  answerLine: number;
  variable: string;
  answerValue: Plain;
  explanation: string;
}

const top = (s: CustomStep) => s.frames[s.frames.length - 1];
export const isSmall = (v: Plain): boolean => typeof v !== 'object' || v === null || (Array.isArray(v) && v.length <= 8 && v.every((x) => typeof x !== 'object'));

/** Questions built from real runs of the interpreter, so the answers are always what the program does. */
export function makeQuestions(mode: Mode, snippetId: string | 'any', seed: number, count = 8): Question[] {
  const r = rng(seed);
  const pool = snippetId === 'any' ? SNIPPETS : SNIPPETS.filter((s) => s.id === snippetId);
  const out: Question[] = [];
  const used = new Set<string>();
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const snippet = pool[Math.floor(r() * pool.length)];
    const call = Math.floor(r() * snippet.calls.length);
    const prog = programFor(snippet, call);
    const trace = runProgram(prog);
    if (trace.error) continue;
    const lines = prog.split('\n');
    const steps = trace.steps;
    const inFn = (i: number) => steps[i].frames.length > 1;
    const cands: number[] = [];
    for (let i = 1; i < steps.length - 1; i++) {
      if (!inFn(i) || !inFn(i + 1)) continue;
      if (mode === 'value') {
        const nx = steps[i + 1], name = nx.changed.find((n) => top(nx).vars.some((v) => v.name === n));
        if (!name) continue;
        const val = top(nx).vars.find((v) => v.name === name)!.value;
        if (!isSmall(val)) continue;
        cands.push(i);
      } else if (steps[i + 1].line !== steps[i].line || true) cands.push(i);
    }
    if (!cands.length) continue;
    const at = cands[Math.floor(r() * cands.length)];
    const key = `${snippet.id}:${call}:${at}`;
    if (used.has(key)) continue;
    used.add(key);
    const nx = steps[at + 1];
    const fnLines = [...new Set(steps.filter((s, i) => i > 0 && s.frames.length > 1).map((s) => s.line))];
    if (mode === 'next') {
      const wrong = shuffle(fnLines.filter((l) => l !== nx.line), seed + at * 31 + out.length).slice(0, 3);
      const opts = shuffle([nx.line, ...wrong], seed + at * 17 + out.length).map((line) => ({ line, text: lines[line - 1].trim() }));
      if (opts.length < 2) continue;
      out.push({ mode, snippet, call, at, lines, steps, prompt: `Line ${steps[at].line} has just run. Which line runs next?`, options: opts, answerLine: nx.line, variable: '', answerValue: null, explanation: `${nx.explanation || nx.action} (line ${nx.line}: ${lines[nx.line - 1].trim()})` });
    } else {
      const name = nx.changed.find((n) => top(nx).vars.some((v) => v.name === n))!;
      const value = top(nx).vars.find((v) => v.name === name)!.value;
      out.push({ mode, snippet, call, at, lines, steps, prompt: `Line ${nx.line} runs next: ${lines[nx.line - 1].trim()}  What is the value of ${name} after it runs?`, options: [], answerLine: nx.line, variable: name, answerValue: value, explanation: nx.explanation || nx.action });
    }
  }
  return out;
}

const norm = (v: Plain): string => (Array.isArray(v) ? `[${v.map(norm).join(',')}]` : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v));

/** Read what the learner typed as a number, true/false, or a list like 3, 1, 4 or [3 1 4]. */
export function parseAnswer(text: string, like: Plain): Plain | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (Array.isArray(like)) {
    const parts = t.replace(/[[\]{}]/g, ' ').split(/[\s,;]+/).filter(Boolean);
    const nums = parts.map(Number);
    return nums.length && nums.every(Number.isFinite) ? nums : undefined;
  }
  if (typeof like === 'boolean') { const l = t.toLowerCase(); return l === 'true' || l === '1' ? true : l === 'false' || l === '0' ? false : undefined; }
  if (typeof like === 'number') { const n = Number(t); return t !== '' && Number.isFinite(n) ? n : undefined; }
  return t;
}

export const sameValue = (a: Plain | undefined, b: Plain): boolean => a !== undefined && norm(a) === norm(b);
export const show = (v: Plain): string => (Array.isArray(v) ? `[${v.join(', ')}]` : v === null ? 'undefined' : String(v));
