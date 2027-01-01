/**
 * Feedback reports. There is no server: a report is checked here in the browser, then posted to a
 * form-to-email service (Web3Forms) using a public access key set in the VITE_FEEDBACK_KEY
 * environment variable. Without the key the report can only be copied or opened in an email app.
 */
import { ALGORITHM_PAGES } from './modules';
import { SITE } from './siteInfo';

export const REPORT_TYPES = ['Confusing step', 'Wrong answer', 'Something is broken', 'Missing explanation', 'Idea or request', 'Other'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
export const LEVELS = ['Complete beginner', 'Some experience', 'Comfortable'] as const;

export interface Report {
  type: string;
  step: string;
  trying: string;
  problem: string;
  expected: string;
  level: string;
  contact: string;
  /** Hidden field: people leave it empty, simple bots fill it in. */
  website: string;
}

export interface Context {
  url: string;
  path: string;
  title: string;
  step: string;
  device: string;
  theme: string;
  language: string;
  installed: boolean;
}

export const emptyReport = (step = ''): Report => ({ type: '', step, trying: '', problem: '', expected: '', level: '', contact: '', website: '' });

export const SEND_URL = 'https://api.web3forms.com/submit';
const COOLDOWN_MS = 60_000;
const MAX_PER_DAY = 5;
const KEY = 'conceptlab-feedback-log';

export const feedbackKey = (): string => String(import.meta.env.VITE_FEEDBACK_KEY ?? '').trim();
export const feedbackEmail = (): string => String(import.meta.env.VITE_FEEDBACK_EMAIL ?? '').trim();

/** Text that reads like a person wrote it: enough words, no key-mashing, no pasted link spam. */
export function looksReal(text: string, minWords: number): boolean {
  const t = text.trim();
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < minWords) return false;
  if (/(.)\1{4,}/.test(t)) return false;
  if ((t.match(/https?:\/\/|www\./gi) ?? []).length > 1) return false;
  const letters = (t.match(/\p{L}/gu) ?? []).length;
  const visible = t.replace(/\s/g, '').length;
  if (visible === 0 || letters / visible < 0.5) return false;
  if (words.length >= 4 && new Set(words.map((w) => w.toLowerCase())).size / words.length < 0.5) return false;
  const vowels = (t.match(/[aeiouAEIOU]/g) ?? []).length;
  const latin = (t.match(/[A-Za-z]/g) ?? []).length;
  if (latin >= 12 && (vowels / latin < 0.18 || vowels / latin > 0.7)) return false;
  return true;
}

export type Errors = Partial<Record<keyof Report, string>>;

/** Every problem with the form, by field. An empty object means the report can be sent. */
export function validateReport(r: Report): Errors {
  const e: Errors = {};
  if (!(REPORT_TYPES as readonly string[]).includes(r.type)) e.type = 'Pick the kind of problem.';
  if (r.step.trim().length < 2) e.step = 'Write the step, like "Step 5 of 12", or "whole page".';
  if (r.step.length > 80) e.step = 'Keep this short, like "Step 5 of 12".';
  if (r.trying.trim().length < 15 || !looksReal(r.trying, 3)) e.trying = 'Tell us what you were doing and what you typed in.';
  if (r.problem.trim().length < 25 || !looksReal(r.problem, 5)) e.problem = 'Say what confused you or went wrong, in a sentence or two.';
  if (r.expected.trim().length < 10 || !looksReal(r.expected, 2)) e.expected = 'Say what you expected or what would have helped.';
  if (!(LEVELS as readonly string[]).includes(r.level)) e.level = 'Pick the one closest to you.';
  if (r.contact.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.contact.trim())) e.contact = 'That email does not look right. You can leave it empty.';
  for (const f of ['trying', 'problem', 'expected'] as const) if (r[f].length > 2000) e[f] = 'Please keep this under 2000 characters.';
  return e;
}

function readLog(): number[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((n) => typeof n === 'number') : []; } catch { return []; }
}

/** One report a minute and five a day from one browser. Returns a message when blocked. */
export function checkLimit(now = Date.now()): string | null {
  const log = readLog().filter((t) => now - t < 86_400_000);
  if (log.length && now - Math.max(...log) < COOLDOWN_MS) return 'You just sent one. Please wait a minute.';
  if (log.length >= MAX_PER_DAY) return 'That is five reports today. Please try again tomorrow.';
  return null;
}

export function recordSend(now = Date.now()) {
  try { localStorage.setItem(KEY, JSON.stringify([...readLog().filter((t) => now - t < 86_400_000), now])); } catch { /* storage may be blocked */ }
}

export function pageTitle(path: string): string {
  const hit = ALGORITHM_PAGES.find((p) => p.path === path);
  if (hit) return hit.title;
  if (path === '/') return 'Home';
  if (path === '/calculator') return 'Calculator';
  if (path === '/about') return 'About';
  return path;
}

/** "Step 5 of 12" from the playback bar, when the page has one. */
export function currentStep(): string {
  const m = document.querySelector('[aria-label="Playback controls"]')?.textContent?.match(/Step\s+(\d+)\s+of\s+(\d+)/);
  return m ? `Step ${m[1]} of ${m[2]}` : '';
}

export function collectContext(path: string): Context {
  const nav = typeof navigator === 'undefined' ? ({} as Navigator) : navigator;
  const dark = document.documentElement.getAttribute('data-theme') ?? 'auto';
  const standalone = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches;
  return {
    url: location.href,
    path,
    title: pageTitle(path),
    step: currentStep(),
    device: `${(nav.userAgent ?? '').slice(0, 140)} | screen ${window.innerWidth}x${window.innerHeight}`,
    theme: dark,
    language: nav.language ?? '',
    installed: standalone,
  };
}

/** The subject carries the type and page so a mail filter on "[ConceptLab]" sorts everything into one label. */
export function buildSubject(r: Report, c: Context): string {
  const step = r.step.trim().replace(/\s+/g, ' ').slice(0, 40);
  return `[ConceptLab] [${r.type}] ${c.title}${step ? ' - ' + step : ''}`;
}

export function buildMessage(r: Report, c: Context): string {
  return [
    `Type: ${r.type}`,
    `Page: ${c.title} (${c.path})`,
    `Step: ${r.step.trim()}`,
    `Reader level: ${r.level}`,
    '',
    'What they were trying to do (and the input used):',
    r.trying.trim(),
    '',
    'What confused them or went wrong:',
    r.problem.trim(),
    '',
    'What they expected or what would have helped:',
    r.expected.trim(),
    '',
    `Contact: ${r.contact.trim() || 'not given'}`,
    `Link: ${c.url}`,
    `Device: ${c.device}`,
    `Theme: ${c.theme}, language ${c.language}, installed app: ${c.installed ? 'yes' : 'no'}`,
  ].join('\n');
}

export function mailtoUrl(r: Report, c: Context): string {
  return `mailto:${feedbackEmail()}?subject=${encodeURIComponent(buildSubject(r, c))}&body=${encodeURIComponent(buildMessage(r, c))}`;
}

/** Where a report goes when sending is not switched on: the owner's address, opened as a ready Gmail message. */
export const reportAddress = (): string => feedbackEmail() || SITE.creator.links.email;

export function gmailUrl(r: Report, c: Context): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(reportAddress())}&su=${encodeURIComponent(buildSubject(r, c))}&body=${encodeURIComponent(buildMessage(r, c))}`;
}

export type SendResult = { ok: true } | { ok: false; message: string };

/** Posts the checked report to the form service. A filled honeypot is dropped quietly (reported as sent). */
export async function sendReport(r: Report, c: Context, doFetch: typeof fetch = fetch): Promise<SendResult> {
  if (r.website.trim()) return { ok: true };
  const key = feedbackKey();
  if (!key) return { ok: false, message: 'Sending is not switched on for this site.' };
  try {
    const res = await doFetch(SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: key,
        subject: buildSubject(r, c),
        from_name: 'ConceptLab feedback',
        replyto: r.contact.trim() || undefined,
        message: buildMessage(r, c),
        botcheck: '',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
    if (res.ok && data.success !== false) { recordSend(); return { ok: true }; }
    return { ok: false, message: data.message || 'The report could not be sent.' };
  } catch {
    return { ok: false, message: 'No internet connection. Try again.' };
  }
}
