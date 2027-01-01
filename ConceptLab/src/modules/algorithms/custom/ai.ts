/**
 * Optional AI helper. It only REWRITES text (pseudocode or another language) into the small C++/JavaScript
 * style the interpreter understands. The AI never runs the algorithm and never decides an answer: the
 * interpreter executes the rewritten code, so every step on screen is computed, not guessed.
 * The key is typed by the user, kept in their browser, and sent only to the AI provider.
 */
/** The AI helper is built and tested but switched off. Set to true to show it on the page. */
export const AI_ENABLED = false;
export const AI_URL = 'https://api.anthropic.com/v1/messages';
export const DEFAULT_MODEL = 'claude-sonnet-5-5';
export const MAX_INPUT = 6000;
const KEY_NAME = 'conceptlab.aikey';

export const SYSTEM_PROMPT = `You convert an algorithm into a small C++ style subset so a teaching tool can step through it.
Rules:
- Keep the user's algorithm EXACTLY as written: same logic, same names, same order. Do not fix bugs, optimise or add features.
- Allowed: int/double/bool/string/auto, vector<int> and int a[], vector<vector<int>>, if/else, for, while, do-while, for (int x : a), break, continue, functions with recursion, return, ternary, && || !, swap(a, b), min, max, abs, pow, sqrt, floor, ceil, a.size(), a.push_back(x), a.pop_back(), cout << ... << endl.
- Not allowed: pointers, classes, structs, templates, maps, sets, input with cin, headers beyond a comment, goto.
- Array positions start at 0. Pseudocode that counts from 1 must be translated faithfully, using 0-based storage with a note in a // comment.
- If the algorithm needs input data, add small sample data at the bottom, then ONE line that calls the function and prints the result with cout.
- Reply with ONE fenced code block and nothing else.`;

export function readKey(): { key: string; remembered: boolean } {
  try {
    const l = localStorage.getItem(KEY_NAME);
    if (l) return { key: l, remembered: true };
  } catch { /* storage blocked */ }
  try {
    const s = sessionStorage.getItem(KEY_NAME);
    if (s) return { key: s, remembered: false };
  } catch { /* storage blocked */ }
  return { key: '', remembered: false };
}
export function saveKey(key: string, remember: boolean) {
  try { localStorage.removeItem(KEY_NAME); sessionStorage.removeItem(KEY_NAME); } catch { /* blocked */ }
  if (!key) return;
  try { (remember ? localStorage : sessionStorage).setItem(KEY_NAME, key); } catch { /* blocked */ }
}

export function extractCode(text: string): string {
  const m = /```[a-zA-Z+]*\n([\s\S]*?)```/.exec(text);
  const code = (m ? m[1] : text).replace(/\r/g, '').trim();
  return code;
}

export interface ConvertArgs {
  apiKey: string;
  model: string;
  code: string;
  /** The reader's message when an earlier attempt could not be run. */
  problem?: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export async function convertWithAI({ apiKey, model, code, problem, fetchImpl = fetch, signal }: ConvertArgs): Promise<string> {
  if (!apiKey.trim()) throw new Error('Paste your AI key first');
  if (code.trim() === '') throw new Error('Type or paste an algorithm first');
  if (code.length > MAX_INPUT) throw new Error(`Please use at most ${MAX_INPUT} characters (you have ${code.length})`);
  const user = problem
    ? `This code could not be run by the tool: ${problem}\nRewrite it so it runs, keeping the same algorithm.\n\n${code}`
    : `Convert this algorithm:\n\n${code}`;
  let res: Response;
  try {
    res = await fetchImpl(AI_URL, {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({ model: model.trim() || DEFAULT_MODEL, max_tokens: 2000, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: user }] }),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('Stopped');
    throw new Error('Could not reach the AI service. Check your internet connection');
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Error('The AI service rejected this key');
    if (res.status === 429) throw new Error('The AI service says you are sending too many requests. Wait a minute and try again');
    if (res.status === 404 || res.status === 400) throw new Error('The AI service did not accept the request. Check the model name');
    throw new Error(`The AI service returned an error (${res.status})`);
  }
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n');
  const out = extractCode(text);
  if (!out) throw new Error('The AI reply had no code in it. Try again');
  return out;
}
