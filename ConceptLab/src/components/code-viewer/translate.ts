/**
 * Turns the C++ listings into a Python view and a textbook-style pseudocode view.
 *
 * The listings are written in a small, regular C++ style (K&R braces, 4-space indent), so a
 * line-based translation is enough. Every output line remembers which C++ lines it came from, so
 * the highlighted step still lines up. When a listing uses something the translator does not
 * understand, the Python view says so instead of showing code that might be wrong.
 */
export type Lang = 'cpp' | 'python' | 'pseudo';

export interface OutLine { text: string; origs: number[] }
export interface Translated { lines: OutLine[]; ok: boolean; why: string[] }

type Spec =
  | { k: 'range'; v: string; a: string; b: string; incl: boolean; down: boolean; step: string }
  | { k: 'each'; vars: string[]; coll: string }
  | { k: 'raw'; text: string };

type Item =
  | { t: 'func'; name: string; params: string[]; origs: number[]; indent: number; lambda?: boolean }
  | { t: 'if' | 'elif' | 'while' | 'dowhile'; cond: string; origs: number[]; indent: number }
  | { t: 'else' | 'do'; origs: number[]; indent: number }
  | { t: 'for'; spec: Spec; origs: number[]; indent: number }
  | { t: 'stmt'; text: string; origs: number[]; indent: number }
  | { t: 'note'; text: string; origs: number[]; indent: number }
  | { t: 'struct'; name: string; body: string; origs: number[]; indent: number };

/* ----------------------------------------------------------------------------- text helpers */

/** Applies fn to the parts of s that are outside string and character literals. */
function outside(s: string, fn: (part: string) => string): string {
  let out = '';
  let buf = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1;
      out += fn(buf) + s.slice(i, j + 1);
      buf = '';
      i = j + 1;
    } else {
      buf += c;
      i++;
    }
  }
  return out + fn(buf);
}

/** The text with string and character literals removed. */
function codeOnly(s: string): string {
  let r = '';
  outside(s, (p) => { r += p; return p; });
  return r;
}

function stripComment(line: string): { code: string; comment: string } {
  let q = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '\\') i++;
      else if (c === q) q = '';
    } else if (c === '"' || c === "'") q = c;
    else if (c === '/' && line[i + 1] === '/') return { code: line.slice(0, i).replace(/\s+$/, ''), comment: line.slice(i + 2).trim() };
  }
  return { code: line.replace(/\s+$/, ''), comment: '' };
}

function depthDelta(s: string): number {
  let d = 0;
  outside(s, (p) => { for (const c of p) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; } return p; });
  return d;
}

function matchParen(s: string, open: number): number {
  let d = 0;
  let q = '';
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '(') d++;
    else if (c === ')') { d--; if (d === 0) return i; }
  }
  return -1;
}

function countBraces(s: string): number {
  let d = 0;
  outside(s, (p) => { for (const c of p) { if (c === '{') d++; else if (c === '}') d--; } return p; });
  return d;
}

/** Splits at commas that are not inside brackets, braces or angle brackets of a type. */
function splitTop(s: string, sep = ','): string[] {
  const parts: string[] = [];
  let d = 0;
  let tpl = 0;
  let cur = '';
  let q = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') { cur += s[++i] ?? ''; } else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c)) d--;
    else if (c === '<' && /\b(vector|pair|queue|stack|set|map|unordered_map|array|tuple|priority_queue)\s*$/.test(cur)) { tpl++; d++; }
    else if (c === '>' && tpl > 0 && s[i - 1] !== '-') { tpl--; d--; }
    if (c === sep && d === 0) { parts.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim() !== '') parts.push(cur.trim());
  return parts;
}

/* ------------------------------------------------------------------------------ structure */

interface Logical { origs: number[]; indent: number; text: string; comment: string }

function logicalLines(code: readonly string[]): Logical[] {
  const out: Logical[] = [];
  let cur: Logical | null = null;
  code.forEach((raw, i) => {
    const { code: c, comment } = stripComment(raw);
    if (!cur && out.length) {
      const prev = out[out.length - 1];
      const ind = raw.length - raw.trimStart().length;
      if (/^(&&|\|\||[-+*/?:])/.test(c.trim()) && !/^(\/\/)/.test(c.trim()) && ind > prev.indent && !/[{};]$/.test(prev.text)) {
        out.pop();
        cur = prev;
      }
    }
    if (cur) {
      cur.origs.push(i + 1);
      cur.text += ' ' + c.trim();
      if (comment) cur.comment = comment;
    } else {
      cur = { origs: [i + 1], indent: raw.length - raw.trimStart().length, text: c.trim(), comment };
    }
    const open = (/^struct\b/.test(cur.text) && countBraces(cur.text) > 0) || depthDelta(cur.text) > 0 || /(&&|\|\||[+\-*/,?:])$/.test(cur.text) && !/^(case|default)/.test(cur.text);
    if (!open) { out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}

const TYPE_WORDS = '(?:unsigned\\s+)?(?:long\\s+long|long|short|int|double|float|bool|char|size_t|auto|string|void|int64_t|uint64_t)';

interface Ctx { why: string[]; aliases: Map<string, string> }

/** Names of structs defined in the listing being translated. */
let USER_TYPES = new Set<string>();

function expandAliases(s: string, ctx: Ctx): string {
  let r = s;
  ctx.aliases.forEach((to, from) => { r = r.replace(new RegExp(`\\b${from}\\b`, 'g'), to); });
  return r;
}

/** Reads `if (cond) rest` and returns the condition and what follows the closing parenthesis. */
function headerParts(text: string, kw: string): { inner: string; rest: string } | null {
  const m = new RegExp(`^${kw}\\s*\\(`).exec(text);
  if (!m) return null;
  const open = m[0].length - 1;
  const close = matchParen(text, open);
  if (close < 0) return null;
  return { inner: text.slice(open + 1, close).trim(), rest: text.slice(close + 1).trim() };
}

function parseFor(inner: string): Spec {
  const parts = splitTop(inner, ';');
  if (parts.length === 3) {
    const init = /^(?:(?:int|long long|long|size_t|auto|unsigned)\s+)?(\w+)\s*=\s*(.+)$/.exec(parts[0]);
    if (init) {
      const v = init[1];
      const cond = new RegExp(`^${v}\\s*(<=|<|>=|>)\\s*(.+)$`).exec(parts[1]);
      const upd = parts[2];
      if (cond) {
        if (new RegExp(`^(${v}\\+\\+|\\+\\+${v})$`).test(upd) && (cond[1] === '<' || cond[1] === '<=')) return { k: 'range', v, a: init[2], b: cond[2], incl: cond[1] === '<=', down: false, step: '1' };
        if (new RegExp(`^(${v}--|--${v})$`).test(upd) && (cond[1] === '>' || cond[1] === '>=')) return { k: 'range', v, a: init[2], b: cond[2], incl: cond[1] === '>=', down: true, step: '1' };
        const st = new RegExp(`^${v}\\s*\\+=\\s*(.+)$`).exec(upd);
        if (st && (cond[1] === '<' || cond[1] === '<=')) return { k: 'range', v, a: init[2], b: cond[2], incl: cond[1] === '<=', down: false, step: st[1] };
        const sd = new RegExp(`^${v}\\s*-=\\s*(.+)$`).exec(upd);
        if (sd && (cond[1] === '>' || cond[1] === '>=')) return { k: 'range', v, a: init[2], b: cond[2], incl: cond[1] === '>=', down: true, step: sd[1] };
      }
    }
    return { k: 'raw', text: inner };
  }
  const each = /^(?:const\s+)?(?:\w[\w:<>, ]*?)\s*&?\s*(\[[^\]]+\]|\w+)\s*:\s*(.+)$/.exec(inner);
  if (each) {
    const names = each[1].startsWith('[') ? each[1].slice(1, -1).split(',').map((x) => x.trim()) : [each[1]];
    return { k: 'each', vars: names, coll: each[2].trim() };
  }
  return { k: 'raw', text: inner };
}

/** Parses the C++ listing into a flat list of items with their indent. */
function parseListing(code: readonly string[], ctx: Ctx): Item[] {
  USER_TYPES = new Set(code.flatMap((l) => { const m = /\bstruct\s+(\w+)/.exec(l); return m ? [m[1]] : []; }));
  const items: Item[] = [];
  let depth = 0;
  const push = (it: Item) => items.push(it);

  const pushBody = (rest: string, origs: number[], indent: number) => {
    const body = rest.replace(/^\{/, '').replace(/\}$/, '').trim();
    if (body) handleText(body, origs, indent);
  };

  const handleText = (text0: string, origs: number[], indent: number, comment = ''): void => {
    let text = text0.trim();
    if (text === '') { if (comment) push({ t: 'note', text: comment, origs, indent }); return; }
    // closing braces
    while (text.startsWith('}')) {
      depth--;
      text = text.slice(1).replace(/^;/, '').trim();
      if (text === '') return;
    }
    const wm = /^while\s*\(/.exec(text);
    if (wm && /;\s*$/.test(text) && depth >= 0 && indent >= 0 && items.some((x) => x.t === 'do')) {
      const h = headerParts(text, 'while');
      if (h && h.rest === ';') { push({ t: 'dowhile', cond: h.inner, origs, indent }); return; }
    }
    if (text === '{') { depth++; return; }
    let m: RegExpExecArray | null;
    if ((m = /^else\s+if\s*/.exec(text))) {
      const h = headerParts(text.slice(5).trim(), 'if');
      if (!h) { ctx.why.push('else if'); return; }
      push({ t: 'elif', cond: h.inner, origs, indent });
      if (h.rest.startsWith('{')) { depth++; pushBody(h.rest.slice(1), origs, indent + 4); } else pushBody(h.rest, origs, indent + 4);
      return;
    }
    if ((m = /^else\b\s*(.*)$/.exec(text))) {
      push({ t: 'else', origs, indent });
      const rest = m[1].trim();
      if (rest.startsWith('{')) { depth++; pushBody(rest.slice(1), origs, indent + 4); } else if (rest) handleText(rest, origs, indent + 4);
      return;
    }
    if (/^do\b\s*\{?\s*$/.test(text)) { push({ t: 'do', origs, indent }); if (text.includes('{')) depth++; return; }
    for (const kw of ['if', 'while', 'for'] as const) {
      const h = headerParts(text, kw);
      if (!h) continue;
      if (kw === 'for') push({ t: 'for', spec: parseFor(h.inner), origs, indent });
      else push({ t: kw, cond: h.inner, origs, indent });
      if (h.rest.startsWith('{')) { depth++; pushBody(h.rest.slice(1), origs, indent + 4); } else if (h.rest) {
        const parts = splitTop(h.rest, ';');
        const ei = parts.findIndex((x, k) => k > 0 && /^else\b/.test(x));
        if (kw === 'if' && ei > 0) {
          parts.slice(0, ei).forEach((x) => handleText(x, origs, indent + 4));
          handleText(parts.slice(ei).join('; '), origs, indent);
        } else handleText(h.rest, origs, indent + 4);
      }
      return;
    }
    const lam = /^auto\s+(\w+)\s*=\s*\[[&=]?\]\s*\((.*)\)\s*(?:->\s*\w+\s*)?\{$/.exec(text);
    if (lam) { push({ t: 'func', name: lam[1], params: splitTop(lam[2]), origs, indent, lambda: true }); depth++; return; }
    // function definition or prototype at the top level
    const fn = new RegExp(`^(?:(?:const|static|inline)\\s+)*(?:${TYPE_WORDS}|[\\w:]+<[^()]*>|[A-Z]\\w*)[\\s*&]+(\\w+)\\s*\\((.*)\\)\\s*(?:const\\s*)?(\\{)?\\s*$`).exec(text);
    const fn1 = new RegExp(`^(?:(?:const|static|inline)\\s+)*(?:${TYPE_WORDS}|[\\w:]+<[^()]*>|[A-Z]\\w*)[\\s*&]+(\\w+)\\s*\\((.*?)\\)\\s*\\{(.*)\\}\\s*$`).exec(text);
    if (fn1 && depth === 0 && !/^(return|else|new|delete|if|for|while)\b/.test(text)) {
      push({ t: 'func', name: fn1[1], params: splitTop(fn1[2]), origs, indent });
      splitTop(fn1[3], ';').forEach((x) => handleText(x, origs, indent + 4));
      return;
    }
    if (fn && depth === 0 && !/^(return|else|new|delete)\b/.test(text)) {
      push({ t: 'func', name: fn[1], params: splitTop(fn[2]), origs, indent });
      if (fn[3]) depth++;
      return;
    }
    if (depth === 0 && /^(?:const\s+)?(?:\w[\w:<>,\s*&]*)\s+\w+\s*\(.*\)\s*;$/.test(text) && !/=/.test(text)) return; // prototype
    const st = /^struct\s+(\w+)\s*\{([\s\S]*)\}\s*;?$/.exec(text);
    if (st) { push({ t: 'struct', name: st[1], body: st[2], origs, indent }); return; }
    if (/^struct\b/.test(text) || /^class\b/.test(text)) { ctx.why.push('a struct'); push({ t: 'stmt', text, origs, indent }); if (text.endsWith('{')) depth++; return; }
    if (/^template\b|^namespace\b|^#/.test(text)) return;
    if (/^using namespace\b/.test(text)) return;
    const al = /^using\s+(\w+)\s*=\s*(.+?);$/.exec(text);
    if (al) { ctx.aliases.set(al[1], expandAliases(al[2], ctx)); return; }
    const td = /^typedef\s+(.+?)\s+(\w+);$/.exec(text);
    if (td) { ctx.aliases.set(td[2], expandAliases(td[1], ctx)); return; }
    if (/\[[&=]?\]/.test(text) && !/\w\[[&=]?\]/.test(text)) { ctx.why.push('a lambda'); }
    // statements, possibly several on one line
    const stmts = splitTop(text, ';');
    for (const s of stmts) {
      if (/^(if|for|while|else)\b/.test(s)) { handleText(s, origs, indent); continue; }
      const braces = countBraces(s);
      if (braces > 0 && !/^[\w\s:<>,*&]+\s*(\w+\s*)?=?\s*\{/.test(s)) depth += braces;
      push({ t: 'stmt', text: s, origs, indent });
    }
    if (comment) push({ t: 'note', text: comment, origs, indent });
  };

  const lines = logicalLines(code);
  for (const l of lines) handleText(expandAliases(l.text, ctx), l.origs, l.indent, l.comment);
  return items;
}

/* ---------------------------------------------------------------------------- shared type map */

type Kind = 'int' | 'double' | 'str' | 'vec' | 'queue' | 'stack' | 'bool' | 'other';

function kindOf(type: string): Kind {
  const t = type.replace(/^(const|static)\s+/g, '').trim();
  if (/^(unsigned\s+)?(long\s+long|long|short|int|size_t|int64_t|uint64_t|char)$/.test(t)) return 'int';
  if (/^(double|float)$/.test(t)) return 'double';
  if (t === 'bool') return 'bool';
  if (t === 'string') return 'str';
  if (/^vector\s*</.test(t)) return 'vec';
  if (/^queue\s*</.test(t)) return 'queue';
  if (/^stack\s*</.test(t)) return 'stack';
  return 'other';
}

interface Decl { type: string; kind: Kind; items: { name: string; init: string | null; ctor: string | null }[] }

function readType(s: string): { type: string; rest: string } | null {
  const um = /^(?:const\s+)?(\w+)\b(?=\s*[*&]?\s*\w)/.exec(s);
  const pm = /^(?:const\s+)?([A-Z]\w*)\s*\*+\s*(?=\w)/.exec(s);
  if (pm) return { type: pm[1], rest: s.slice(pm[0].length).trim() };
  if (um && USER_TYPES.has(um[1])) return { type: um[1], rest: s.slice(um[0].length).trim() };
  const cs = /^(?:const\s+)?char\s*\*\s*/.exec(s);
  if (cs) return { type: 'string', rest: s.slice(cs[0].length) };
  const m0 = new RegExp(`^((?:(?:const|static)\\s+)*)(${TYPE_WORDS})\\b\\s*`).exec(s);
  if (m0) return { type: (m0[1] + m0[2]).trim(), rest: s.slice(m0[0].length) };
  const m1 = /^((?:(?:const|static)\s+)*)(vector|queue|stack|pair|set|map|unordered_map)\s*</.exec(s);
  if (m1) {
    let d = 0;
    for (let i = m1[0].length - 1; i < s.length; i++) {
      if (s[i] === '<') d++;
      else if (s[i] === '>') { d--; if (d === 0) return { type: s.slice(0, i + 1).trim(), rest: s.slice(i + 1).trim() }; }
    }
  }
  return null;
}

function parseDecl(stmt: string): Decl | null {
  const t = readType(stmt.trim());
  if (!t) return null;
  const rest = t.rest.replace(/^[&*]\s*/, '');
  if (/^\*/.test(t.rest) || rest === '' || /^[(=]/.test(rest)) return null;
  const items = splitTop(rest).map((d) => {
    const m = /^&?\s*(\w+)\s*(?:\[([^\]]*)\])?\s*(?:=\s*([\s\S]+)|\(([\s\S]*)\)|(\{[\s\S]*\}))?$/.exec(d.trim());
    if (!m) return null;
    return { name: m[1], init: m[3] ?? m[5] ?? (m[2] !== undefined ? `__array(${m[2]})` : null), ctor: m[4] ?? null };
  });
  if (items.some((x) => x === null)) return null;
  if (items.some((x) => x && x.name === 'return')) return null;
  return { type: t.type, kind: kindOf(t.type), items: items as Decl['items'] };
}

function structFields(body: string): { name: string; def: string }[] | null {
  if (/[()]/.test(body)) return null;
  const out: { name: string; def: string }[] = [];
  for (const part of splitTop(body, ';')) {
    const t = readType(part.trim());
    const m = /^((?:const\s+)?[\w:<>]+(?:\s+\w+)?)\s*([\s\S]*)$/.exec(part.trim());
    const typeText = t ? t.type : m ? m[1] : '';
    const names = (t ? t.rest : m?.[2] ?? '').trim();
    if (!names) return null;
    for (const d of splitTop(names)) {
      const nm = /^([&*\s]*)(\w+)/.exec(d);
      if (!nm) return null;
      const isPtr = nm[1].includes('*') || /\*/.test(typeText);
      const k = kindOf(typeText.replace(/\*/g, '').trim());
      out.push({ name: nm[2], def: isPtr ? 'None' : k === 'double' ? '0.0' : k === 'bool' ? 'False' : k === 'str' ? '""' : k === 'int' ? '0' : k === 'vec' ? 'None' : 'None' });
    }
  }
  return out;
}

/* -------------------------------------------------------------------------------- python */

const PY_KEYWORDS = new Set(['in', 'is', 'from', 'lambda', 'def', 'del', 'pass', 'as', 'with', 'global', 'yield', 'class', 'import', 'try', 'except', 'raise', 'finally', 'nonlocal', 'assert', 'async', 'await', 'elif']);
const PY_SHADOW = new Set(['len', 'sum', 'list', 'range', 'str', 'dict', 'set', 'map', 'filter', 'id', 'type', 'input', 'all', 'any', 'iter', 'next', 'hash', 'bin', 'max', 'min', 'abs', 'int', 'float', 'print', 'round', 'pow', 'sorted', 'reversed', 'zip', 'object']);

class Py {
  kinds = new Map<string, Kind>();
  uses = new Set<string>();
  why: string[];
  constructor(ctx: Ctx) { this.why = ctx.why; }

  ident(s: string): string {
    return outside(s, (p) => p.replace(/\b[A-Za-z_]\w*\b(?!\s*\()/g, (w, off: number, all: string) => {
      if (all[off - 1] === '.') return w;
      return PY_KEYWORDS.has(w) || PY_SHADOW.has(w) ? w + '_' : w;
    }).replace(/\b(in|is|from|lambda|def|del|pass|as|with|global|yield|class|import|try|except|raise|finally|nonlocal|assert|async|await|elif)\b(?=\s*\()/g, '$1_'));
  }

  /** Wraps a count in parentheses unless it is a plain name or number. */
  cnt(e: string): string { const x = this.expr(e); return /^[\w.]+$/.test(x) ? x : `(${x})`; }

  kindOfExpr(e: string): Kind | undefined { const m = /^(\w+)/.exec(e.trim()); return m ? this.kinds.get(m[1]) : undefined; }

  ternary(e: string): string {
    // handle innermost ?: inside a segment bounded by ( , = or start
    for (let guard = 0; guard < 6; guard++) {
      let q = -1;
      let d = 0;
      let inStr = '';
      for (let i = 0; i < e.length; i++) {
        const c = e[i];
        if (inStr) { if (c === '\\') i++; else if (c === inStr) inStr = ''; continue; }
        if (c === '"' || c === "'") { inStr = c; continue; }
        if ('([{'.includes(c)) d++;
        else if (')]}'.includes(c)) d--;
        else if (c === '?') { q = i; break; }
      }
      if (q < 0) return e;
      // boundaries at the same depth
      let s = q - 1;
      d = 0;
      for (; s >= 0; s--) {
        const c = e[s];
        if (')]}'.includes(c)) d++;
        else if ('([{'.includes(c)) { if (d === 0) break; d--; }
        else if (d === 0 && (c === ',' || (c === '=' && !'=!<>'.includes(e[s - 1] ?? '') && e[s + 1] !== '='))) break;
        else if (d === 0 && /^return\s/.test(e.slice(Math.max(0, s - 6), s + 1)) && c === 'n') { /* after return */ }
      }
      let start = s + 1;
      const rm = /^\s*return\s+/.exec(e.slice(start));
      if (rm) start += rm[0].length;
      let colon = -1;
      d = 0;
      let nested = 0;
      for (let i = q + 1; i < e.length; i++) {
        const c = e[i];
        if ('([{'.includes(c)) d++;
        else if (')]}'.includes(c)) { if (d === 0) break; d--; }
        else if (d === 0 && c === '?') nested++;
        else if (d === 0 && c === ':') { if (nested === 0) { colon = i; break; } nested--; }
      }
      if (colon < 0) return e;
      let end = e.length;
      d = 0;
      for (let i = colon + 1; i < e.length; i++) {
        const c = e[i];
        if ('([{'.includes(c)) d++;
        else if (')]}'.includes(c)) { if (d === 0) { end = i; break; } d--; }
        else if (d === 0 && c === ',') { end = i; break; }
      }
      const cond = e.slice(start, q).trim();
      const a = e.slice(q + 1, colon).trim();
      const b = e.slice(colon + 1, end).trim();
      e = `${e.slice(0, start)}(${a} if ${cond} else ${b})${e.slice(end)}`;
    }
    return e;
  }

  expr(src: string, intDiv = false): string {
    let e = src.trim();
    e = e.replace(/\bnew\s+(\w+)\s*[{(]([^{}()]*)[})]/g, '$1($2)');
    e = e.replace(/\b(min|max)\(\{([^{}]*)\}\)/g, '$1($2)').replace(/^return\s*\{\s*\}$/, 'return []').replace(/^return\s*\{([^{}]+,[^{}]+)\}$/, 'return ($1)');
    e = this.ternary(e);
    e = outside(e, (p) => {
      let r = p;
      r = r.replace(/(\d)(?:ull|ULL|ul|UL|u|U|ll|LL|l|L)\b/g, '$1');
      r = r.replace(/\bnullptr\b|\bNULL\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False');
      r = r.replace(/\b(INT_MAX|LLONG_MAX|DBL_MAX|LONG_MAX)\b/g, () => { this.uses.add('math'); return 'math.inf'; });
      r = r.replace(/\b(INT_MIN|LLONG_MIN|DBL_MIN)\b/g, () => { this.uses.add('math'); return '-math.inf'; });
      r = r.replace(/(\b[\w.\[\]]+)\.begin\(\)\s*,\s*\1\.end\(\)/g, '$1');
      r = r.replace(/!\s*([\w.\[\]]+)\.empty\(\)/g, '$1').replace(/([\w.\[\]]+)\.empty\(\)/g, 'not $1');
      r = r.replace(/([\w.\[\]]+(?:\([^()]*\))?)\.size\(\)/g, 'len($1)').replace(/([\w.\[\]]+)\.length\(\)/g, 'len($1)');
      r = r.replace(/(\w+)\.push_back\(/g, '$1.append(').replace(/(\w+)\.pop_back\(\)/g, '$1.pop()');
      r = r.replace(/(\w+)\.back\(\)/g, '$1[-1]').replace(/(\w+)\.front\(\)/g, '$1[0]').replace(/(\w+)\.top\(\)/g, '$1[-1]');
      r = r.replace(/(\w+)\.push\(/g, (_m, v: string) => (this.kinds.get(v) === 'queue' || this.kinds.get(v) === 'stack' ? `${v}.append(` : `${v}.push(`));
      r = r.replace(/(\w+)\.pop\(\)/g, (_m, v: string) => (this.kinds.get(v) === 'queue' ? `${v}.popleft()` : `${v}.pop()`));
      r = r.replace(/\((?:int|long long|long|size_t)\)\s*(\w+(?:\[[^\]]*\])?(?:\([^()]*\))?)/g, 'int($1)').replace(/\((?:double|float)\)\s*(\w+(?:\[[^\]]*\])?(?:\([^()]*\))?)/g, 'float($1)');
      r = r.replace(/\((?:int|long long|long)\)\s*\(/g, 'int(').replace(/\((?:double|float)\)\s*\(/g, 'float(');
      r = r.replace(/static_cast<\w+(?: \w+)?>\(/g, '(');
      r = r.replace(/\b(isdigit|isalpha|isalnum|isupper|islower|isspace)\(([\w.\[\]]+)\)/g, '$2.$1()').replace(/\bstod\(/g, 'float(').replace(/\bstoi\(/g, 'int(').replace(/\bto_string\(/g, 'str(');
      r = r.replace(/\bfabs\(/g, 'abs(').replace(/\b(sqrt|floor|ceil|log|log2|log10|exp|sin|cos|tan|atan|atan2|fmod|hypot|erf|lgamma|tgamma)\(/g, (_m, f: string) => { this.uses.add('math'); return f === 'fmod' ? 'math.fmod(' : f === 'tgamma' ? 'math.gamma(' : `math.${f}(`; });
      r = r.replace(/\bpow\(([^(),]+),\s*([^(),]+)\)/g, '($1 ** $2)');
      r = r.replace(/&&/g, ' and ').replace(/\|\|/g, ' or ').replace(/!(?!=)/g, 'not ');
      r = r.replace(/->/g, '.');
      if (intDiv) r = r.replace(/(?<![/])\/(?![/=])/g, '//');
      return r.replace(/ {2,}/g, ' ');
    });
    if (/\+\+|--/.test(codeOnly(e))) this.why.push('++ or -- inside an expression');
    if (/[{}]/.test(codeOnly(e))) this.why.push('a brace initialiser');
    if (/\.(begin|end)\(/.test(codeOnly(e))) this.why.push('iterators');
    return this.ident(e);
  }

  /** Python for a C++ condition. */
  cond(c: string): string { return this.expr(c); }

  declare(d: Decl, indent: number, origs: number[]): { text: string; indent: number; origs: number[] }[] {
    const outl: string[] = [];
    for (const it of d.items) {
      this.kinds.set(it.name, d.kind);
      const name = this.ident(it.name);
      const intDiv = d.kind === 'int';
      if (d.kind === 'vec') {
        const inner = /^vector\s*<\s*(.+)\s*>$/.exec(d.type)?.[1].trim() ?? '';
        const zero = kindOf(inner) === 'double' ? '0.0' : kindOf(inner) === 'bool' ? 'False' : kindOf(inner) === 'str' ? '""' : '0';
        if (it.ctor !== null) {
          const args = splitTop(it.ctor);
          if (args.length === 0) outl.push(`${name} = []`);
          else if (/^vector\s*</.test(inner)) {
            const innerArgs = /\(([\s\S]*)\)\s*$/.exec(args[1] ?? '');
            const innerParts = innerArgs ? splitTop(innerArgs[1]) : [];
            if (innerParts.length) outl.push(`${name} = [[${this.expr(innerParts[1] ?? '0')}] * ${this.cnt(innerParts[0])} for _ in range(${this.expr(args[0])})]`);
            else outl.push(`${name} = [[] for _ in range(${this.expr(args[0])})]`);
          } else if (args.length === 1) outl.push(`${name} = [${zero}] * ${this.cnt(args[0])}`);
          else outl.push(`${name} = [${this.expr(args[1])}] * ${this.cnt(args[0])}`);
        } else if (it.init) {
          const init = it.init.trim();
          if (init.startsWith('{')) outl.push(`${name} = [${splitTop(init.slice(1, -1)).map((x) => this.expr(x)).join(', ')}]`);
          else if (init.startsWith('__array(')) outl.push(`${name} = [${zero}] * ${this.cnt(init.slice(8, -1))}`);
          else outl.push(`${name} = ${this.expr(init)}`);
        } else outl.push(`${name} = []`);
      } else if (d.kind === 'queue') {
        this.uses.add('deque');
        outl.push(`${name} = deque()`);
      } else if (d.kind === 'stack') outl.push(`${name} = []`);
      else if (d.kind === 'other') { if (d.type !== 'auto' && !USER_TYPES.has(d.type) && !/^[A-Z]/.test(d.type)) this.why.push(`type ${d.type}`); outl.push(`${name} = ${it.init ? this.expr(it.init) : 'None'}`); }
      else if (it.init !== null) {
        if (it.init.startsWith('__array(')) outl.push(`${name} = [0] * ${this.cnt(it.init.slice(8, -1))}`);
        else outl.push(`${name} = ${this.expr(it.init, intDiv)}`);
      } else if (it.ctor !== null) outl.push(`${name} = ${this.expr(it.ctor)}`);
      else if (d.kind === 'str') outl.push(`${name} = ""`);
      else outl.push(`${name} = ${d.kind === 'double' ? '0.0' : d.kind === 'bool' ? 'False' : '0'}`);
    }
    return outl.map((text) => ({ text, indent, origs }));
  }

  stmt(s0: string): string[] {
    const s = s0.trim();
    if (s === '') return [];
    if (/^delete\b/.test(s)) return [];
    if (/(^|[=(,]\s*|return\s+)\*\s*\w+\s*\(|\b(max_element|min_element|accumulate|iota|fill|lower_bound|upper_bound|binary_search|unique|nth_element)\b|::/.test(s)) this.why.push('a C++ library call');
    if (/^(return|break|continue)\b/.test(s)) {
      const m = /^return\s*(.*)$/.exec(s);
      if (m) return [m[1] === '' ? 'return' : `return ${this.expr(m[1], this.retInt)}`];
      return [s];
    }
    if (/^cout\b/.test(s)) {
      const parts = s.split('<<').slice(1).map((x) => x.trim()).filter((x) => x !== 'endl' && x !== '"\\n"');
      return [`print(${parts.map((x) => this.expr(x)).join(', ')})`];
    }
    const sw = /^swap\((.+),\s*(.+)\)$/.exec(s);
    if (sw) return [`${this.expr(sw[1])}, ${this.expr(sw[2])} = ${this.expr(sw[2])}, ${this.expr(sw[1])}`];
    const srt = /^sort\(\s*([\w.\[\]]+)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)$/.exec(s);
    if (srt) return [`${this.expr(srt[1])}.sort()`];
    const rev = /^reverse\(\s*([\w.\[\]]+)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)$/.exec(s);
    if (rev) return [`${this.expr(rev[1])}.reverse()`];
    const asg = /^(\w+)\.assign\((.+),\s*(.+)\)$/.exec(s);
    if (asg) return [`${this.ident(asg[1])}[:] = [${this.expr(asg[3])}] * ${this.cnt(asg[2])}`];
    const inc = /^(?:(\+\+|--)\s*([\w.\[\]>-]+)|([\w.\[\]>-]+)\s*(\+\+|--))$/.exec(s);
    if (inc) { const v = inc[2] ?? inc[3]; const op = inc[1] ?? inc[4]; return [`${this.expr(v)} ${op === '++' ? '+=' : '-='} 1`]; }
    const posts = [...s.matchAll(/(\w+)(\+\+|--)(?=\s*[\]);,]|\s*$)/g)];
    if (posts.length && !/\?|&&|\|\|/.test(s) && !/^(?:\+\+|--)/.test(s) && !/(\+\+|--)\s*\w/.test(s.replace(/(\w+)(\+\+|--)/g, ''))) {
      const rest = s.replace(/(\w+)(\+\+|--)/g, '$1');
      return [...this.stmt(rest), ...posts.map((m) => `${this.ident(m[1])} ${m[2] === '++' ? '+=' : '-='} 1`)];
    }
    const decl = parseDecl(s);
    if (decl) return ['\u0000DECL' + JSON.stringify(decl)];
    const as = /^([\w.\[\]>-]+(?:\[[^\]]*\])*)\s*(=|\+=|-=|\*=|\/=|%=|<<=|>>=|\|=|&=|\^=)\s*([\s\S]+)$/.exec(s);
    if (as) {
      const lhsVar = /^(\w+)/.exec(as[1])?.[1] ?? '';
      const lhsKind = this.kinds.get(lhsVar);
      const isElem = /\[/.test(as[1]);
      const intLike = lhsKind === 'int' && !isElem;
      let op = as[2];
      if (op === '/=' && intLike) op = '//=';
      return [`${this.expr(as[1])} ${op} ${this.expr(as[3], intLike || (isElem && this.vecInt.has(lhsVar)))}`];
    }
    if (/^[A-Za-z_][\w:<>*&]*[\s*&]+\*?[A-Za-z_]\w*/.test(s) && !/^(not|new|delete|throw|co_return|goto)\b/.test(s)) this.why.push('a declaration of an unknown type');
    if (/(^|[=(,]\s*|return\s+)\*\s*\w+\s*\(|\b(max_element|min_element|accumulate|iota|fill|lower_bound|upper_bound|binary_search|unique|nth_element)\b|::/.test(s)) this.why.push('a C++ library call');
    return [this.expr(s)];
  }

  retInt = false;
  vecInt = new Set<string>();
}

function pyParam(p: string, py: Py): string {
  const m = /^(?:const\s+)?(.+?)\s*([&*]*)\s*(\w+)(?:\[\])?\s*$/.exec(p.trim());
  if (!m) return py.ident(p);
  py.kinds.set(m[3], kindOf(m[1].trim()));
  if (kindOf(m[1].trim()) === 'vec') {
    const inner = /^vector\s*<\s*(.+)\s*>$/.exec(m[1].trim())?.[1].trim() ?? '';
    if (kindOf(inner) === 'int') py.vecInt.add(m[3]);
  }
  return py.ident(m[3]);
}

function toPython(code: readonly string[]): Translated {
  const ctx: Ctx = { why: [], aliases: new Map() };
  const items = parseListing(code, ctx);
  const py = new Py(ctx);
  const out: OutLine[] = [];
  const emit = (indent: number, text: string, origs: number[]) => out.push({ text: ' '.repeat(indent) + text, origs });
  const doStack: number[] = [];
  items.forEach((it) => {
    switch (it.t) {
      case 'func': {
        if (!it.lambda) py.kinds.clear();
        const ps = it.params.map((p) => pyParam(p, py));
        emit(it.indent, `def ${py.ident(it.name)}(${ps.join(', ')}):`, it.origs);
        if (it.lambda) {
          const names = new Set<string>();
          const at = items.indexOf(it);
          for (let k = at + 1; k < items.length && items[k].indent > it.indent; k++) {
            const x = items[k];
            if (x.t === 'stmt') { const m = /^(\w+)\s*(?:=|[-+*/%]=)(?!=)/.exec(x.text); if (m && !ps.includes(m[1])) names.add(py.ident(m[1])); }
          }
          if (names.size) emit(it.indent + 4, `nonlocal ${[...names].join(', ')}`, it.origs);
        }
        break;
      }
      case 'if': emit(it.indent, `if ${py.cond(it.cond)}:`, it.origs); break;
      case 'elif': emit(it.indent, `elif ${py.cond(it.cond)}:`, it.origs); break;
      case 'else': emit(it.indent, 'else:', it.origs); break;
      case 'while': emit(it.indent, `while ${py.cond(it.cond)}:`, it.origs); break;
      case 'do': emit(it.indent, 'while True:', it.origs); doStack.push(it.indent); break;
      case 'dowhile': emit(it.indent + 4, `if not (${py.cond(it.cond)}): break`, it.origs); doStack.pop(); break;
      case 'for': {
        const sp = it.spec;
        if (sp.k === 'range') {
          const v = py.ident(sp.v);
          py.kinds.set(sp.v, 'int');
          const a = py.expr(sp.a, true);
          let b = py.expr(sp.b, true);
          const stepn = sp.step === '1' ? '' : py.expr(sp.step, true);
          if (!sp.down) {
            if (sp.incl) b = /^\d+$/.test(b) ? String(Number(b) + 1) : `${b} + 1`;
            emit(it.indent, `for ${v} in range(${a}, ${b}${stepn ? `, ${stepn}` : ''}):`, it.origs);
          } else {
            if (sp.incl) b = /^-?\d+$/.test(b) ? String(Number(b) - 1) : `${b} - 1`;
            emit(it.indent, `for ${v} in range(${a}, ${b}, -${stepn || '1'}):`, it.origs);
          }
        } else if (sp.k === 'each') {
          sp.vars.forEach((v) => py.kinds.set(v, 'other'));
          emit(it.indent, `for ${sp.vars.map((v) => py.ident(v)).join(', ')} in ${py.expr(sp.coll)}:`, it.origs);
        } else { ctx.why.push('an unusual for loop'); emit(it.indent, `for ${py.expr(sp.text)}:`, it.origs); }
        break;
      }
      case 'note': emit(it.indent, `# ${it.text}`, it.origs); break;
      case 'struct': {
        const fields = structFields(it.body);
        if (fields === null) { ctx.why.push('a struct with methods'); break; }
        emit(it.indent, `class ${it.name}:`, it.origs);
        emit(it.indent + 4, `def __init__(self${fields.map((f) => `, ${py.ident(f.name)}=${f.def}`).join('')}):`, it.origs);
        fields.forEach((f) => emit(it.indent + 8, `self.${py.ident(f.name)} = ${py.ident(f.name)}`, it.origs));
        if (!fields.length) emit(it.indent + 8, 'pass', it.origs);
        break;
      }
      case 'stmt': {
        if (/^struct\b|^class\b/.test(it.text)) { emit(it.indent, `# ${it.text}`, it.origs); break; }
        for (const l of py.stmt(it.text)) {
          if (l.startsWith('\u0000DECL')) {
            const d = JSON.parse(l.slice(5)) as Decl;
            py.declare(d, it.indent, it.origs).forEach((o) => emit(o.indent, o.text, o.origs));
          } else emit(it.indent, l, it.origs);
        }
        break;
      }
    }
  });
  // drop trailing "do" fixups: nothing to do. Add imports as the first line.
  const imports: string[] = [];
  if (py.uses.has('math')) imports.push('import math');
  if (py.uses.has('deque')) imports.push('from collections import deque');
  out.unshift(...imports.map((text) => ({ text, origs: [] as number[] })));
  // an empty block (or one holding only comments) needs a body
  const fixed: OutLine[] = [];
  const indOf = (t: string) => t.length - t.trimStart().length;
  out.forEach((l, i) => {
    fixed.push(l);
    if (!/:$/.test(l.text)) return;
    let k = i + 1;
    while (k < out.length && out[k].text.trim().startsWith('#')) k++;
    const next = out[k];
    if (!next || indOf(next.text) <= indOf(l.text)) {
      // place pass after the comment lines that belong to this block
      let j = i + 1;
      while (j < k) { fixed.push(out[j]); j++; }
      fixed.push({ text: `${' '.repeat(indOf(l.text) + 4)}pass`, origs: l.origs });
      out.splice(i + 1, k - i - 1);
    }
  });
  const why = [...new Set(ctx.why)];
  return { lines: fixed.filter((l) => l.text.trim() !== ''), ok: why.length === 0, why };
}

/* ------------------------------------------------------------------------------- pseudocode */

function pseudoExpr(src: string, intDiv: boolean): string {
  const t = new Py({ why: [], aliases: new Map() });
  let e = t.ternary(src.trim());
  e = outside(e, (p) => {
    let r = p;
    r = r.replace(/(\d)(?:ull|ULL|ul|UL|u|U|ll|LL|l|L)\b/g, '$1');
    r = r.replace(/\bnullptr\b|\bNULL\b/g, 'nil');
    r = r.replace(/\b(INT_MAX|LLONG_MAX|DBL_MAX|LONG_MAX)\b/g, '∞').replace(/\b(INT_MIN|LLONG_MIN|DBL_MIN)\b/g, '−∞');
    r = r.replace(/(\b[\w.\[\]]+)\.begin\(\)\s*,\s*\1\.end\(\)/g, '$1');
    r = r.replace(/!\s*([\w.\[\]]+)\.empty\(\)/g, '$1 is not empty').replace(/([\w.\[\]]+)\.empty\(\)/g, '$1 is empty');
    r = r.replace(/([\w.\[\]]+(?:\([^()]*\))?)\.(?:size|length)\(\)/g, 'length($1)');
    r = r.replace(/\((?:int|long long|long|size_t|double|float)\)\s*/g, '').replace(/static_cast<\w+(?: \w+)?>\(/g, '(');
    r = r.replace(/\bfabs\(/g, 'abs(').replace(/\bpow\(([^(),]+),\s*([^(),]+)\)/g, '$1^$2').replace(/\bsqrt\(/g, '√(');
    r = r.replace(/&&/g, ' and ').replace(/\|\|/g, ' or ').replace(/!(?!=)/g, 'not ').replace(/!=/g, '≠').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/==/g, '=');
    r = r.replace(/->/g, '.').replace(/%/g, ' mod ').replace(/\bstd::/g, '').replace(/ - /g, ' − ');
    r = r.replace(/\b(min|max)\(\{([^{}]*)\}\)/g, '$1($2)').replace(/\{\s*\}/g, 'empty').replace(/\{([^{}]*)\}/g, '($1)');
    if (intDiv) r = r.replace(/(?<![/])\/(?![/=])/g, ' div ');
    return r.replace(/ {2,}/g, ' ');
  });
  return e.replace(/'(.)'/g, '"$1"');
}

function pseudoStmt(s0: string, kinds: Map<string, Kind>): string[] {
  const s = s0.trim();
  if (s === '') return [];
  const rm = /^return\s*(.*)$/.exec(s);
  if (rm) return [rm[1] === '' ? 'return' : `return ${pseudoExpr(rm[1], false)}`];
  if (/^(break|continue)$/.test(s)) return [s];
  if (/^cout\b/.test(s)) return [`print ${s.split('<<').slice(1).map((x) => x.trim()).filter((x) => x !== 'endl').map((x) => pseudoExpr(x, false)).join(', ')}`];
  const sw = /^swap\((.+),\s*(.+)\)$/.exec(s);
  if (sw) return [`swap ${pseudoExpr(sw[1], false)} and ${pseudoExpr(sw[2], false)}`];
  const srt = /^sort\(\s*([\w.\[\]]+)\.begin\(\)/.exec(s);
  if (srt) return [`sort ${srt[1]}`];
  const rev = /^reverse\(\s*([\w.\[\]]+)\.begin\(\)/.exec(s);
  if (rev) return [`reverse ${rev[1]}`];
  const pb = /^([\w.\[\]>-]+)\.(?:push_back|push)\((.*)\)$/.exec(s);
  if (pb) return [`add ${pseudoExpr(pb[2], false)} to ${pb[1]}`];
  const pp = /^([\w.\[\]>-]+)\.(?:pop_back|pop)\(\)$/.exec(s);
  if (pp) return [`remove from ${pp[1]}`];
  const asg = /^(\w+)\.assign\((.+),\s*(.+)\)$/.exec(s);
  if (asg) return [`${asg[1]} ← ${asg[2]} copies of ${pseudoExpr(asg[3], false)}`];
  const inc = /^(?:(\+\+|--)\s*([\w.\[\]>-]+)|([\w.\[\]>-]+)\s*(\+\+|--))$/.exec(s);
  if (inc) { const v = inc[2] ?? inc[3]; const op = inc[1] ?? inc[4]; return [`${v} ← ${v} ${op === '++' ? '+' : '−'} 1`]; }
  const decl = parseDecl(s);
  if (decl) {
    const out: string[] = [];
    decl.items.forEach((it) => {
      kinds.set(it.name, decl.kind);
      if (it.init !== null && !it.init.startsWith('__array(') && !it.init.startsWith('{')) out.push(`${it.name} ← ${pseudoExpr(it.init, decl.kind === 'int')}`);
      else if (decl.kind === 'vec') {
        const args = it.ctor !== null ? splitTop(it.ctor) : [];
        if (it.init?.startsWith('{')) out.push(`${it.name} ← [${splitTop(it.init.slice(1, -1)).map((x) => pseudoExpr(x, false)).join(', ')}]`);
        else if (it.init?.startsWith('__array(')) out.push(`${it.name} ← array of size ${pseudoExpr(it.init.slice(8, -1), false)}`);
        else if (args.length === 0) out.push(`${it.name} ← empty list`);
        else if (args.length === 1) out.push(`${it.name} ← list of ${pseudoExpr(args[0], false)} zeros`);
        else out.push(`${it.name} ← list of ${pseudoExpr(args[0], false)} copies of ${pseudoExpr(args[1], false)}`);
      } else if (decl.kind === 'queue') out.push(`${it.name} ← empty queue`);
      else if (decl.kind === 'stack') out.push(`${it.name} ← empty stack`);
    });
    return out;
  }
  const as = /^([\w.\[\]>-]+(?:\[[^\]]*\])*)\s*(=|\+=|-=|\*=|\/=|%=)\s*([\s\S]+)$/.exec(s);
  if (as) {
    const lhsVar = /^(\w+)/.exec(as[1])?.[1] ?? '';
    const intLike = kinds.get(lhsVar) === 'int' && !/\[/.test(as[1]);
    const lhs = pseudoExpr(as[1], false);
    const rhs = pseudoExpr(as[3], intLike);
    if (as[2] === '=') return [`${lhs} ← ${rhs}`];
    const op = as[2][0] === '-' ? '−' : as[2][0] === '/' ? (intLike ? 'div' : '/') : as[2][0] === '%' ? 'mod' : as[2][0];
    return [`${lhs} ← ${lhs} ${op} ${rhs}`];
  }
  return [pseudoExpr(s, false)];
}

/** One less than an expression, folding a trailing number: n − 1 becomes n − 2. */
function lessOne(b: string): string {
  if (/^\d+$/.test(b)) return String(Number(b) - 1);
  const m = /^(.*\S)\s*[−-]\s*(\d+)$/.exec(b);
  return m ? `${m[1]} − ${Number(m[2]) + 1}` : `${b} − 1`;
}
function moreOne(b: string): string {
  if (/^-?\d+$/.test(b)) return String(Number(b) + 1);
  const m = /^(.*\S)\s*[−-]\s*(\d+)$/.exec(b);
  if (m) return Number(m[2]) === 1 ? m[1] : `${m[1]} − ${Number(m[2]) - 1}`;
  return `${b} + 1`;
}

function toPseudo(code: readonly string[]): Translated {
  const ctx: Ctx = { why: [], aliases: new Map() };
  const items = parseListing(code, ctx);
  const kinds = new Map<string, Kind>();
  const out: OutLine[] = [];
  const emit = (indent: number, text: string, origs: number[]) => text.split('\n').forEach((t) => out.push({ text: ' '.repeat(indent) + t, origs }));
  items.forEach((it) => {
    switch (it.t) {
      case 'func': {
        kinds.clear();
        const ps = it.params.map((p) => {
          const m = /^(?:const\s+)?(.+?)\s*([&*]*)\s*(\w+)(?:\[\])?\s*$/.exec(p.trim());
          if (m) kinds.set(m[3], kindOf(m[1].trim()));
          return m ? m[3] : p;
        });
        emit(it.indent, `${it.name}(${ps.join(', ')})`, it.origs);
        break;
      }
      case 'if': emit(it.indent, `if ${pseudoExpr(it.cond, false)} then`, it.origs); break;
      case 'elif': emit(it.indent, `else if ${pseudoExpr(it.cond, false)} then`, it.origs); break;
      case 'else': emit(it.indent, 'else', it.origs); break;
      case 'while': emit(it.indent, `while ${pseudoExpr(it.cond, false)} do`, it.origs); break;
      case 'do': emit(it.indent, 'repeat', it.origs); break;
      case 'dowhile': emit(it.indent, `until not (${pseudoExpr(it.cond, false)})`, it.origs); break;
      case 'for': {
        const sp = it.spec;
        if (sp.k === 'range') {
          kinds.set(sp.v, 'int');
          const a = pseudoExpr(sp.a, true);
          const b = pseudoExpr(sp.b, true);
          const stepTxt = sp.step === '1' ? '' : ` by ${pseudoExpr(sp.step, true)}`;
          if (!sp.down) emit(it.indent, `for ${sp.v} ← ${a} to ${sp.incl ? b : lessOne(b)}${stepTxt} do`, it.origs);
          else emit(it.indent, `for ${sp.v} ← ${a} down to ${sp.incl ? b : moreOne(b)}${stepTxt} do`, it.origs);
        } else if (sp.k === 'each') emit(it.indent, `for each ${sp.vars.join(', ')} in ${pseudoExpr(sp.coll, false)} do`, it.origs);
        else {
          const parts = splitTop(sp.text, ';');
          const init = parts[0] ? pseudoStmt(parts[0], kinds).join('; ') : '';
          const upd = parts[2] ? pseudoStmt(parts[2], kinds).join('; ') : '';
          emit(it.indent, `${init ? `${init}; ` : ''}while ${pseudoExpr(parts[1] ?? 'true', false)} do${upd ? ` (then ${upd})` : ''}`, it.origs);
        }
        break;
      }
      case 'note': emit(it.indent, `▷ ${it.text}`, it.origs); break;
      case 'struct': { const f = structFields(it.body); emit(it.indent, `record ${it.name}${f ? ` with ${f.map((x) => x.name).join(', ')}` : ''}`, it.origs); break; }
      case 'stmt':
        if (/^struct\b|^class\b/.test(it.text)) { emit(it.indent, `record ${it.text.replace(/^(struct|class)\s*/, '').replace(/\s*\{.*$/, '')}`, it.origs); break; }
        pseudoStmt(it.text, kinds).forEach((l) => emit(it.indent, l, it.origs));
        break;
    }
  });
  return { lines: out.filter((l) => l.text.trim() !== ''), ok: true, why: [] };
}

/* -------------------------------------------------------------------------------- public */

const cache = new WeakMap<readonly string[], Partial<Record<Lang, Translated>>>();

export function translate(code: readonly string[], lang: Exclude<Lang, 'cpp'>): Translated {
  const hit = cache.get(code)?.[lang];
  if (hit) return hit;
  let res: Translated;
  try {
    res = lang === 'python' ? toPython(code) : toPseudo(code);
  } catch {
    res = { lines: [], ok: false, why: ['the translator could not read this listing'] };
  }
  cache.set(code, { ...cache.get(code), [lang]: res });
  return res;
}
