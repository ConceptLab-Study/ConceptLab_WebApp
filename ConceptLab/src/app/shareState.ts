/**
 * Shareable links: the values typed into the page's boxes, menus and options are packed into the
 * address (?s=...). Opening that address fills the same values back in. Nothing is stored anywhere.
 */
export type Saved = Record<string, string>;

const SKIP = /playback speed|jump to step/i;

function labelOf(el: HTMLElement): string {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria.trim();
  const id = el.id;
  if (id) {
    const l = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (l?.textContent) return l.textContent.trim();
  }
  const wrap = el.closest('label');
  if (wrap?.textContent) return wrap.textContent.trim().slice(0, 60);
  return (el.getAttribute('placeholder') ?? el.getAttribute('name') ?? el.tagName).trim();
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function fields(root: ParentNode): { el: Field; key: string }[] {
  const seen = new Map<string, number>();
  const out: { el: Field; key: string }[] = [];
  root.querySelectorAll<Field>('input, textarea, select').forEach((el) => {
    if (el instanceof HTMLInputElement && ['button', 'submit', 'hidden', 'file', 'password'].includes(el.type)) return;
    if (el.closest('[role="dialog"], [data-no-share]')) return;
    const label = labelOf(el);
    if (SKIP.test(label)) return;
    const optionKey = el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox') ? `${label}=${el.value}` : label;
    const n = (seen.get(optionKey) ?? 0) + 1;
    seen.set(optionKey, n);
    out.push({ el, key: `${optionKey}#${n}` });
  });
  return out;
}

function valueOf(el: Field): string {
  if (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) return el.checked ? '1' : '0';
  return el.value;
}

export function captureState(root: ParentNode): Saved {
  const state: Saved = {};
  fields(root).forEach(({ el, key }) => { state[key] = valueOf(el); });
  const jump = root.querySelector<HTMLInputElement>('input[aria-label="Jump to step"]');
  if (jump) state['@step'] = jump.value;
  return state;
}

function setValue(el: Field, value: string): void {
  if (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) {
    if (el.checked !== (value === '1')) el.click();
    return;
  }
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

/** Fills the page from a saved state. Choosing a menu option can add new boxes, so it makes a few passes. */
export function applyState(root: ParentNode, state: Saved): void {
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    fields(root).forEach(({ el, key }) => {
      const want = state[key];
      if (want === undefined || valueOf(el) === want) return;
      setValue(el, want);
      changed = true;
    });
    if (!changed) break;
  }
}

export function applyStep(root: ParentNode, state: Saved): void {
  const want = state['@step'];
  const jump = root.querySelector<HTMLInputElement>('input[aria-label="Jump to step"]');
  if (want !== undefined && jump && jump.value !== want) setValue(jump, want);
}

export function encodeState(state: Saved): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeState(text: string): Saved | null {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const raw = JSON.parse(json) as unknown;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const out: Saved = {};
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && k.length < 200 && v.length < 5000) out[k] = v;
    return out;
  } catch {
    return null;
  }
}
