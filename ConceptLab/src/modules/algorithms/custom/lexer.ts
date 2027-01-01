/** Turns source text into tokens. Understands C++ and JavaScript style code. No eval anywhere. */
export type TokKind = 'num' | 'str' | 'id' | 'op' | 'eof';
export interface Tok { kind: TokKind; text: string; line: number; start: number; end: number; isFloat?: boolean }

export class CodeError extends Error {
  constructor(message: string, public line: number) { super(message); }
}

const OPS3 = ['===', '!=='];
const OPS2 = ['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '<<', '->', '::', '=>'];
const ONE = '+-*/%=<>!&|^~?:;,.(){}[]';

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new CodeError('A /* comment is never closed', line);
      for (const ch of src.slice(i, end + 2)) if (ch === '\n') line++;
      i = end + 2;
      continue;
    }
    if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; } // #include lines
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i))!;
      let text = m[0];
      let j = i + text.length;
      while (/[fFlLuU]/.test(src[j] ?? '')) j++; // 10L, 1.5f
      out.push({ kind: 'num', text, line, start: i, end: j, isFloat: /[.eE]/.test(text) });
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
      out.push({ kind: 'id', text: src.slice(i, j), line, start: i, end: j });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      let s = '';
      while (j < n && src[j] !== c) {
        if (src[j] === '\n') throw new CodeError('A text value is not closed before the end of the line', line);
        if (src[j] === '\\') {
          const e = src[j + 1];
          s += e === 'n' ? '\n' : e === 't' ? '\t' : e === '0' ? '\0' : e;
          j += 2;
        } else s += src[j++];
      }
      if (j >= n) throw new CodeError('A text value is never closed', line);
      out.push({ kind: 'str', text: s, line, start: i, end: j + 1 });
      i = j + 1;
      continue;
    }
    const three = src.slice(i, i + 3);
    const two = src.slice(i, i + 2);
    if (OPS3.includes(three)) { out.push({ kind: 'op', text: three === '===' ? '==' : '!=', line, start: i, end: i + 3 }); i += 3; continue; }
    if (OPS2.includes(two)) { out.push({ kind: 'op', text: two, line, start: i, end: i + 2 }); i += 2; continue; }
    if (ONE.includes(c)) { out.push({ kind: 'op', text: c, line, start: i, end: i + 1 }); i++; continue; }
    throw new CodeError(`The character "${c}" is not supported`, line);
  }
  out.push({ kind: 'eof', text: '', line, start: n, end: n });
  return out;
}
