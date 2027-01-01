import { describe, expect, it, vi } from 'vitest';
import { convertWithAI, extractCode, AI_URL } from '../ai';
import { runProgram } from '../interpreter';

const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('optional AI converter', () => {
  it('extracts the code block', () => {
    expect(extractCode('Here:\n```cpp\nint a = 1;\n```\nDone')).toBe('int a = 1;');
    expect(extractCode('int a = 1;')).toBe('int a = 1;');
  });
  it('sends the key only to the AI service and returns code the interpreter can run', async () => {
    const f = reply({ content: [{ type: 'text', text: '```cpp\nint s = 0;\nfor (int i = 1; i <= 3; i++) s += i;\ncout << s;\n```' }] });
    const code = await convertWithAI({ apiKey: 'sk-test', model: 'm', code: 'sum 1 to 3', fetchImpl: f });
    const call = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(call[0]).toBe(AI_URL);
    expect((call[1].headers as Record<string, string>)['x-api-key']).toBe('sk-test');
    expect(String(call[1].body)).not.toContain('sk-test');
    expect(runProgram(code).output).toBe('6');
  });
  it('gives friendly errors', async () => {
    await expect(convertWithAI({ apiKey: '', model: 'm', code: 'x' })).rejects.toThrow(/key/);
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: '' })).rejects.toThrow(/algorithm/);
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: 'x'.repeat(7000) })).rejects.toThrow(/at most/);
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: 'x', fetchImpl: reply({}, 401) })).rejects.toThrow(/rejected/);
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: 'x', fetchImpl: reply({}, 429) })).rejects.toThrow(/too many/);
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: 'x', fetchImpl: reply({ content: [] }) })).rejects.toThrow(/no code/);
    const down = vi.fn(async () => { throw new TypeError('network'); }) as unknown as typeof fetch;
    await expect(convertWithAI({ apiKey: 'k', model: 'm', code: 'x', fetchImpl: down })).rejects.toThrow(/Could not reach/);
  });
});
