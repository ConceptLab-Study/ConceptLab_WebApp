import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildMessage, buildSubject, checkLimit, currentStep, emptyReport, looksReal, recordSend, sendReport, validateReport, type Context, type Report,
} from './feedback';

const good: Report = {
  ...emptyReport('Step 5 of 12'),
  type: 'Confusing step',
  trying: 'Binary search for 23 in the list 2 5 8 12 16 23 38 56',
  problem: 'Step 5 says mid is 3 but when I work it out myself I get 4.',
  expected: 'A line showing how the middle position is worked out.',
  level: 'Complete beginner',
};
const ctx: Context = { url: 'https://x.test/algorithms/binary-search', path: '/algorithms/binary-search', title: 'Binary search', step: 'Step 5 of 12', device: 'UA | screen 360x640', theme: 'dark', language: 'en', installed: false };

afterEach(() => { vi.unstubAllEnvs(); localStorage.clear(); });

describe('looksReal', () => {
  it('accepts normal sentences and rejects mashing, repeats and link spam', () => {
    expect(looksReal('Step 5 says mid is 3 but I got 4', 5)).toBe(true);
    expect(looksReal('asdfghjkl qwertyuiop zxcvbnm lkjhgf', 3)).toBe(false);
    expect(looksReal('aaaaaaaaa bbbbbb cccccc', 3)).toBe(false);
    expect(looksReal('test test test test test test', 3)).toBe(false);
    expect(looksReal('buy now http://a.com and http://b.com cheap', 3)).toBe(false);
    expect(looksReal('12345 67890 11223 44556', 3)).toBe(false);
    expect(looksReal('too short', 5)).toBe(false);
  });
});

describe('validateReport', () => {
  it('passes a complete report', () => expect(validateReport(good)).toEqual({}));
  it('asks for every required box', () => {
    const e = validateReport(emptyReport());
    expect(Object.keys(e).sort()).toEqual(['expected', 'level', 'problem', 'step', 'trying', 'type']);
  });
  it('rejects junk, a bad email and over-long text but allows an empty email', () => {
    expect(validateReport({ ...good, problem: 'ksjdhfksjdhf ksjdhf sdkjfh sdkjfh' }).problem).toBeTruthy();
    expect(validateReport({ ...good, contact: 'not-an-email' }).contact).toBeTruthy();
    expect(validateReport({ ...good, contact: 'me@example.com' })).toEqual({});
    expect(validateReport({ ...good, trying: 'word '.repeat(500) }).trying).toBeTruthy();
  });
});

describe('currentStep', () => {
  it('reads "Step n of m" from the playback bar, or gives nothing', () => {
    document.body.innerHTML = '<div role="group" aria-label="Playback controls"><span>Step 7 of 31</span></div>';
    expect(currentStep()).toBe('Step 7 of 31');
    document.body.innerHTML = '';
    expect(currentStep()).toBe('');
  });
});

describe('subject and message', () => {
  it('puts the tag, type, page and step in the subject so a mail filter can sort it', () => {
    expect(buildSubject(good, ctx)).toBe('[ConceptLab] [Confusing step] Binary search - Step 5 of 12');
  });
  it('lists every answer, the link and the device', () => {
    const m = buildMessage(good, ctx);
    for (const t of [good.trying, good.problem, good.expected, 'Complete beginner', ctx.url, 'screen 360x640', 'not given']) expect(m).toContain(t);
  });
});

describe('limits', () => {
  it('allows the first report, blocks the next within a minute, and caps five a day', () => {
    const t0 = 1_000_000_000_000;
    expect(checkLimit(t0)).toBeNull();
    recordSend(t0);
    expect(checkLimit(t0 + 10_000)).toMatch(/wait a minute/);
    expect(checkLimit(t0 + 61_000)).toBeNull();
    for (let i = 1; i < 5; i++) recordSend(t0 + i * 61_000);
    expect(checkLimit(t0 + 6 * 61_000)).toMatch(/five reports/);
    expect(checkLimit(t0 + 90_000_000)).toBeNull();
  });
});

describe('sendReport', () => {
  it('posts the key, tagged subject and message, and records the send', async () => {
    vi.stubEnv('VITE_FEEDBACK_KEY', 'abc123');
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    expect(await sendReport({ ...good, contact: 'me@example.com' }, ctx, f as unknown as typeof fetch)).toEqual({ ok: true });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://api.web3forms.com/submit');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ access_key: 'abc123', subject: '[ConceptLab] [Confusing step] Binary search - Step 5 of 12', replyto: 'me@example.com', botcheck: '' });
    expect(body.message).toContain('Step 5 says mid is 3');
    expect(checkLimit()).toMatch(/wait a minute/);
  });
  it('drops a filled honeypot without sending, and reports a missing key, a service error and no network', async () => {
    vi.stubEnv('VITE_FEEDBACK_KEY', 'abc123');
    const f = vi.fn();
    expect(await sendReport({ ...good, website: 'http://spam.test' }, ctx, f as unknown as typeof fetch)).toEqual({ ok: true });
    expect(f).not.toHaveBeenCalled();
    f.mockResolvedValueOnce({ ok: false, json: async () => ({ success: false, message: 'Invalid key' }) });
    expect(await sendReport(good, ctx, f as unknown as typeof fetch)).toEqual({ ok: false, message: 'Invalid key' });
    f.mockRejectedValueOnce(new Error('offline'));
    expect((await sendReport(good, ctx, f as unknown as typeof fetch))).toMatchObject({ ok: false, message: expect.stringMatching(/connection/) });
    vi.stubEnv('VITE_FEEDBACK_KEY', '');
    expect(await sendReport(good, ctx, f as unknown as typeof fetch)).toMatchObject({ ok: false });
  });
});
