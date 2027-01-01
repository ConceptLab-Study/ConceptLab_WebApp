import { CodeError, tokenize, type Tok } from './lexer';

export type Kind = 'int' | 'float' | 'dyn' | 'bool' | 'string';
export interface TypeInfo { kind: Kind; vec: boolean; elem: Kind; auto?: boolean; ref?: boolean; word: string }

export type Expr = { line: number; s: number; e: number } & (
  | { k: 'num'; v: number; isFloat: boolean }
  | { k: 'str'; v: string }
  | { k: 'bool'; v: boolean }
  | { k: 'id'; name: string }
  | { k: 'arr'; items: Expr[] }
  | { k: 'bin'; op: string; l: Expr; r: Expr }
  | { k: 'un'; op: string; x: Expr }
  | { k: 'asg'; op: string; target: Expr; x: Expr }
  | { k: 'upd'; op: '++' | '--'; prefix: boolean; target: Expr }
  | { k: 'idx'; obj: Expr; i: Expr }
  | { k: 'call'; name: string; args: Expr[] }
  | { k: 'mcall'; obj: Expr; name: string; args: Expr[] }
  | { k: 'prop'; obj: Expr; name: string }
  | { k: 'cond'; c: Expr; a: Expr; b: Expr }
  | { k: 'cast'; type: TypeInfo; x: Expr }
);

export interface Declarator { name: string; dims: Expr[]; init?: Expr; ctor?: Expr[] }
export type Stmt = { line: number; text: string } & (
  | { k: 'decl'; type: TypeInfo; items: Declarator[] }
  | { k: 'expr'; x: Expr }
  | { k: 'print'; args: Expr[]; nl: boolean }
  | { k: 'if'; c: Expr; a: Stmt; b?: Stmt }
  | { k: 'while'; c: Expr; body: Stmt }
  | { k: 'dowhile'; c: Expr; body: Stmt }
  | { k: 'for'; init?: Stmt; c?: Expr; update?: Expr; body: Stmt }
  | { k: 'foreach'; type: TypeInfo; name: string; iter: Expr; body: Stmt }
  | { k: 'ret'; x?: Expr }
  | { k: 'break' }
  | { k: 'continue' }
  | { k: 'block'; body: Stmt[] }
);
export interface Param { name: string; type: TypeInfo | null }
export interface FuncDef { name: string; params: Param[]; body: Stmt[]; ret: Kind; line: number }
export interface Program { funcs: FuncDef[]; top: Stmt[]; indexNames: Set<string> }

const BASE = new Set(['int', 'long', 'double', 'float', 'bool', 'char', 'string', 'auto', 'void', 'let', 'var', 'const', 'unsigned', 'short', 'size_t', 'signed', 'vector', 'array', 'boolean', 'number', 'String']);
const QUAL = new Set(['const', 'unsigned', 'signed', 'long', 'short', 'static', 'constexpr']);
const FLOATS = new Set(['double', 'float']);
const INTS = new Set(['int', 'long', 'short', 'size_t', 'unsigned', 'signed', 'char']);

function kindOf(word: string): Kind {
  if (FLOATS.has(word)) return 'float';
  if (INTS.has(word)) return 'int';
  if (word === 'bool' || word === 'boolean') return 'bool';
  if (word === 'string' || word === 'String') return 'string';
  return 'dyn';
}

export function parseProgram(src: string): Program {
  const toks = tokenize(src);
  let p = 0;
  const indexNames = new Set<string>();
  const peek = (o = 0) => toks[Math.min(p + o, toks.length - 1)];
  const isOp = (t: string, o = 0) => peek(o).kind === 'op' && peek(o).text === t;
  const isId = (t: string, o = 0) => peek(o).kind === 'id' && peek(o).text === t;
  const fail = (msg: string, tok: Tok = peek()): never => { throw new CodeError(msg, tok.line); };
  const eat = (t: string): Tok => {
    if (!isOp(t)) fail(`Expected "${t}" but found ${peek().kind === 'eof' ? 'the end of the code' : `"${peek().text}"`}`);
    return toks[p++];
  };
  const maybe = (t: string) => (isOp(t) ? (p++, true) : false);
  const text = (a: number, b: number) => src.slice(a, b).replace(/\s+/g, ' ').trim();

  // ----- types -----
  const isTypeStart = (o = 0): boolean => {
    const t = peek(o);
    if (t.kind !== 'id') return false;
    if (t.text === 'std' && peek(o + 1).text === '::') return true;
    if (!BASE.has(t.text)) return false;
    if (t.text === 'const' || t.text === 'let' || t.text === 'var') return true;
    // "string" or "array" could be a variable name in JS style: a type is followed by a name (or <, &, *)
    const nx = peek(o + 1);
    return nx.kind === 'id' || nx.text === '<' || nx.text === '&' || nx.text === '*' || (BASE.has(t.text) && QUAL.has(t.text));
  };
  function parseType(): TypeInfo {
    let word = '';
    let vec = false;
    let elem: Kind = 'dyn';
    if (isId('std') && isOp('::', 1)) p += 2;
    while (peek().kind === 'id' && QUAL.has(peek().text)) { word = word || peek().text; p++; if (isId('std')) p += 2; }
    if (peek().kind === 'id' && BASE.has(peek().text) && !QUAL.has(peek().text)) {
      word = peek().text;
      p++;
      if (word === 'long' || word === 'short') { while (isId('long') || isId('int')) p++; }
    } else if (!word) fail('A type was expected here');
    if ((word === 'vector' || word === 'array') && isOp('<')) {
      vec = true;
      p++;
      const inner = parseType();
      elem = inner.vec ? 'dyn' : inner.kind;
      if (isOp(',')) { p++; while (!isOp('>') && peek().kind !== 'eof') p++; }
      eat('>');
    } else if (word === 'vector' || word === 'array') vec = true;
    // "long long", "unsigned int"
    while (peek().kind === 'id' && (QUAL.has(peek().text) || peek().text === 'int') && !(isOp('=', 1))) {
      if (peek(1).kind === 'id' || isOp('&', 1)) p++; else break;
    }
    let ref = false;
    if (isOp('&')) { p++; ref = true; }
    if (isOp('*')) fail('Pointers are not supported yet. Use an array or vector instead');
    const base: Kind = vec ? 'dyn' : kindOf(word);
    return { kind: base, vec, elem, auto: word === 'auto', ref, word };
  }

  // ----- expressions -----
  const mk = <T extends object>(t: Tok, s: number, node: T): Expr => ({ line: t.line, s, e: toks[p - 1].end, ...node } as unknown as Expr);

  function parseExpr(): Expr { return parseAssign(); }
  function parseAssign(): Expr {
    const start = peek();
    const left = parseCond();
    const t = peek();
    if (t.kind === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(t.text)) {
      if (left.k !== 'id' && left.k !== 'idx') fail('Only a variable or an array cell can be assigned to', t);
      p++;
      const x = parseAssign();
      return mk(start, start.start, { k: 'asg', op: t.text, target: left, x });
    }
    return left;
  }
  function parseCond(): Expr {
    const start = peek();
    const c = parseBin(0);
    if (maybe('?')) {
      const a = parseAssign();
      eat(':');
      const b = parseAssign();
      return mk(start, start.start, { k: 'cond', c, a, b });
    }
    return c;
  }
  const LEVELS: string[][] = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
  function parseBin(level: number): Expr {
    if (level >= LEVELS.length) return parseUnary();
    const start = peek();
    let l = parseBin(level + 1);
    while (peek().kind === 'op' && LEVELS[level].includes(peek().text)) {
      const op = toks[p++].text;
      const r = parseBin(level + 1);
      l = mk(start, start.start, { k: 'bin', op, l, r });
    }
    return l;
  }
  function parseUnary(): Expr {
    const t = peek();
    if (t.kind === 'op' && ['!', '-', '+', '~'].includes(t.text)) { p++; const x = parseUnary(); return mk(t, t.start, { k: 'un', op: t.text, x }); }
    if (t.kind === 'op' && (t.text === '++' || t.text === '--')) {
      p++;
      const target = parseUnary();
      if (target.k !== 'id' && target.k !== 'idx') fail('++ and -- need a variable or an array cell', t);
      return mk(t, t.start, { k: 'upd', op: t.text as '++' | '--', prefix: true, target });
    }
    if (isOp('(') && isTypeStart(1) && peek(1).text !== 'const') {
      // a cast such as (double) x
      const save = p;
      p++;
      try {
        const type = parseType();
        if (isOp(')')) { p++; const x = parseUnary(); return mk(t, t.start, { k: 'cast', type, x }); }
      } catch { /* not a cast */ }
      p = save;
    }
    return parsePostfix();
  }
  function parsePostfix(): Expr {
    const start = peek();
    let x = parsePrimary();
    for (;;) {
      if (isOp('[')) {
        p++;
        const i = parseExpr();
        eat(']');
        collectIdents(i);
        x = mk(start, start.start, { k: 'idx', obj: x, i });
      } else if (isOp('.')) {
        p++;
        const nameTok = peek();
        if (nameTok.kind !== 'id') fail('A name was expected after "."');
        p++;
        if (isOp('(')) { const args = parseArgs(); x = mk(start, start.start, { k: 'mcall', obj: x, name: nameTok.text, args }); }
        else x = mk(start, start.start, { k: 'prop', obj: x, name: nameTok.text });
      } else if (isOp('++') || isOp('--')) {
        const op = toks[p++].text as '++' | '--';
        if (x.k !== 'id' && x.k !== 'idx') fail('++ and -- need a variable or an array cell');
        x = mk(start, start.start, { k: 'upd', op, prefix: false, target: x });
      } else break;
    }
    return x;
  }
  function collectIdents(e: Expr) {
    switch (e.k) {
      case 'id': indexNames.add(e.name); break;
      case 'bin': collectIdents(e.l); collectIdents(e.r); break;
      case 'un': collectIdents(e.x); break;
      case 'cast': collectIdents(e.x); break;
      default: break;
    }
  }
  function parseArgs(): Expr[] {
    eat('(');
    const args: Expr[] = [];
    if (!isOp(')')) { do args.push(parseAssign()); while (maybe(',')); }
    eat(')');
    return args;
  }
  function parsePrimary(): Expr {
    const t = peek();
    if (t.kind === 'num') { p++; return mk(t, t.start, { k: 'num', v: Number(t.text), isFloat: !!t.isFloat }); }
    if (t.kind === 'str') { p++; return mk(t, t.start, { k: 'str', v: t.text }); }
    if (t.kind === 'op' && t.text === '(') { p++; const x = parseExpr(); eat(')'); return x; }
    if (t.kind === 'op' && t.text === '{') {
      p++;
      const items: Expr[] = [];
      if (!isOp('}')) { do { if (isOp('}')) break; items.push(parseAssign()); } while (maybe(',')); }
      eat('}');
      return mk(t, t.start, { k: 'arr', items });
    }
    if (t.kind === 'op' && t.text === '[') {
      p++;
      const items: Expr[] = [];
      if (!isOp(']')) { do { if (isOp(']')) break; items.push(parseAssign()); } while (maybe(',')); }
      eat(']');
      return mk(t, t.start, { k: 'arr', items });
    }
    if (t.kind === 'id') {
      if (t.text === 'true' || t.text === 'false') { p++; return mk(t, t.start, { k: 'bool', v: t.text === 'true' }); }
      if (t.text === 'static_cast' && isOp('<', 1)) {
        p += 2;
        const type = parseType();
        eat('>');
        eat('(');
        const x = parseExpr();
        eat(')');
        return mk(t, t.start, { k: 'cast', type, x });
      }
      if (t.text === 'std' && isOp('::', 1)) { p += 2; return parsePrimary(); }
      if ((t.text === 'vector' || t.text === 'array') && isOp('<', 1)) {
        parseType();
        const args = isOp('(') ? parseArgs() : [];
        return mk(t, t.start, { k: 'call', name: 'vector', args });
      }
      p++;
      if (isOp('::')) fail('Scope names with :: are not supported (except std::)', t);
      if (isOp('(')) { const args = parseArgs(); return mk(t, t.start, { k: 'call', name: t.text, args }); }
      return mk(t, t.start, { k: 'id', name: t.text });
    }
    return fail(t.kind === 'eof' ? 'The code ends in the middle of an expression' : `Unexpected "${t.text}"`);
  }

  // ----- statements -----
  function parseDecl(): Stmt {
    const first = peek();
    const type = parseType();
    const items: Declarator[] = [];
    do {
      const nameTok = peek();
      if (nameTok.kind !== 'id') fail('A variable name was expected here');
      p++;
      const d: Declarator = { name: nameTok.text, dims: [] };
      while (isOp('[')) { p++; if (!isOp(']')) d.dims.push(parseExpr()); eat(']'); if (isOp(']')) break; }
      if (isOp('(')) d.ctor = parseArgs();
      else if (maybe('=')) d.init = parseAssign();
      else if (isOp('{')) d.init = parsePrimary();
      items.push(d);
    } while (maybe(','));
    eat(';');
    return { k: 'decl', type, items, line: first.line, text: text(first.start, toks[p - 1].end) };
  }

  function parseBlockOrStmt(): Stmt {
    return parseStmt();
  }
  function parseBlock(): Stmt[] {
    eat('{');
    const body: Stmt[] = [];
    while (!isOp('}')) {
      if (peek().kind === 'eof') fail('A { block is never closed with }');
      body.push(parseStmt());
    }
    eat('}');
    return body;
  }
  function parseStmt(): Stmt {
    const t = peek();
    const base = { line: t.line };
    if (isOp('{')) { const body = parseBlock(); return { ...base, k: 'block', body, text: '{ ... }' }; }
    if (isOp(';')) { p++; return { ...base, k: 'block', body: [], text: ';' }; }
    if (t.kind === 'id') {
      switch (t.text) {
        case 'if': {
          p++;
          eat('(');
          const c = parseExpr();
          eat(')');
          const a = parseBlockOrStmt();
          let b: Stmt | undefined;
          if (isId('else')) { p++; b = parseBlockOrStmt(); }
          return { ...base, k: 'if', c, a, b, text: `if (${text(c.s, c.e)})` };
        }
        case 'while': {
          p++;
          eat('(');
          const c = parseExpr();
          eat(')');
          return { ...base, k: 'while', c, body: parseBlockOrStmt(), text: `while (${text(c.s, c.e)})` };
        }
        case 'do': {
          p++;
          const body = parseBlockOrStmt();
          if (!isId('while')) fail('"do { ... }" must be followed by while (...)');
          p++;
          eat('(');
          const c = parseExpr();
          eat(')');
          eat(';');
          return { ...base, k: 'dowhile', c, body, text: `while (${text(c.s, c.e)})` };
        }
        case 'for': {
          p++;
          eat('(');
          // for (type x : v) or for (const x of v)
          let q = p, depth = 0, each = false;
          for (; q < toks.length; q++) {
            const tk = toks[q];
            if (tk.kind === 'op' && '([{'.includes(tk.text)) depth++;
            else if (tk.kind === 'op' && ')]}'.includes(tk.text)) { if (depth === 0) break; depth--; }
            else if (depth === 0 && tk.kind === 'op' && tk.text === ';') break;
            else if (depth === 0 && ((tk.kind === 'op' && tk.text === ':') || (tk.kind === 'id' && tk.text === 'of'))) { each = true; break; }
          }
          if (each) {
            const type = isTypeStart() ? parseType() : { kind: 'dyn' as Kind, vec: false, elem: 'dyn' as Kind, word: 'var' };
            const nameTok = peek();
            if (nameTok.kind !== 'id') fail('A loop variable name was expected');
            p++;
            if (!(isOp(':') || isId('of'))) fail('Expected ":" in the for loop');
            p++;
            const iter = parseExpr();
            eat(')');
            return { ...base, k: 'foreach', type, name: nameTok.text, iter, body: parseBlockOrStmt(), text: `for (${text(t.start, iter.e)})` };
          }
          let init: Stmt | undefined;
          if (!isOp(';')) {
            if (isTypeStart()) init = parseDecl();
            else { const x = parseExpr(); eat(';'); init = { ...base, k: 'expr', x, text: text(x.s, x.e) }; }
          } else p++;
          const c = isOp(';') ? undefined : parseExpr();
          eat(';');
          const update = isOp(')') ? undefined : parseExpr();
          eat(')');
          return { ...base, k: 'for', init, c, update, body: parseBlockOrStmt(), text: `for (${text(t.start, toks[p - 1].end).slice(5)}` };
        }
        case 'return': {
          p++;
          const x = isOp(';') ? undefined : parseExpr();
          eat(';');
          return { ...base, k: 'ret', x, text: text(t.start, toks[p - 1].end) };
        }
        case 'break': p++; eat(';'); return { ...base, k: 'break', text: 'break;' };
        case 'continue': p++; eat(';'); return { ...base, k: 'continue', text: 'continue;' };
        case 'using': { while (!isOp(';') && peek().kind !== 'eof') p++; eat(';'); return { ...base, k: 'block', body: [], text: '' }; }
        case 'cout': {
          p++;
          const args: Expr[] = [];
          while (maybe('<<')) {
            if (isId('endl') || (isId('std') && isOp('::', 1) && isId('endl', 2))) { while (!isId('endl')) p++; p++; args.push({ k: 'str', v: '\n', line: t.line, s: 0, e: 0 } as Expr); continue; }
            args.push(parseBin(7)); // above comparison so "<<" chains stop correctly
          }
          eat(';');
          return { ...base, k: 'print', args, nl: false, text: text(t.start, toks[p - 1].end) };
        }
        case 'print': case 'println': case 'puts': {
          if (isOp('(', 1)) {
            p++;
            const args = parseArgs();
            maybe(';');
            return { ...base, k: 'print', args, nl: true, text: text(t.start, toks[p - 1].end) };
          }
          break;
        }
        case 'console': {
          if (isOp('.', 1) && isId('log', 2)) {
            p += 3;
            const args = parseArgs();
            maybe(';');
            return { ...base, k: 'print', args, nl: true, text: text(t.start, toks[p - 1].end) };
          }
          break;
        }
        case 'function': {
          fail('Functions must be at the top level, not inside another block', t);
          break;
        }
        default: break;
      }
      if (isTypeStart()) return parseDecl();
    }
    const x = parseExpr();
    maybe(';');
    if (toks[p - 1].text !== ';' && !isOp('}') && peek().kind !== 'eof' && peek().line === toks[p - 1].line) fail(`Expected ";" after the statement, found "${peek().text}"`);
    return { ...base, k: 'expr', x, text: text(x.s, x.e) };
  }

  // ----- program -----
  const funcs: FuncDef[] = [];
  const top: Stmt[] = [];
  function parseParams(): Param[] {
    eat('(');
    const params: Param[] = [];
    if (isId('void') && isOp(')', 1)) p++;
    while (!isOp(')')) {
      if (peek().kind === 'eof') fail('The parameter list is never closed with )');
      const hasType = isTypeStart();
      const type = hasType ? parseType() : null;
      const nameTok = peek();
      if (nameTok.kind !== 'id') fail('A parameter name was expected');
      p++;
      let arr = false;
      while (isOp('[')) { p++; if (!isOp(']')) parseExpr(); eat(']'); arr = true; }
      if (maybe('=')) parseAssign();
      params.push({ name: nameTok.text, type: type && arr ? { ...type, vec: true, elem: type.kind, ref: true } : type });
      if (!maybe(',')) break;
    }
    eat(')');
    return params;
  }
  while (peek().kind !== 'eof') {
    const t = peek();
    if (isId('function') && peek(1).kind === 'id' && isOp('(', 2)) {
      p++;
      const name = toks[p++].text;
      const params = parseParams();
      funcs.push({ name, params, body: parseBlock(), ret: 'dyn', line: t.line });
      continue;
    }
    // C++ function: type name ( ... ) {
    if (isTypeStart()) {
      const save = p;
      let isFn = false;
      let ret: Kind = 'dyn';
      try {
        const type = parseType();
        if (peek().kind === 'id' && isOp('(', 1)) {
          // find the matching ) and see if { follows
          let q = p + 1, depth = 0;
          for (; q < toks.length; q++) {
            if (toks[q].text === '(' && toks[q].kind === 'op') depth++;
            else if (toks[q].text === ')' && toks[q].kind === 'op') { depth--; if (depth === 0) break; }
          }
          isFn = toks[q + 1]?.text === '{';
          ret = type.word === 'void' ? 'dyn' : type.vec ? 'dyn' : type.kind;
        }
      } catch { /* a declaration */ }
      p = save;
      if (isFn) {
        parseType();
        const name = toks[p++].text;
        const params = parseParams();
        funcs.push({ name, params, body: parseBlock(), ret, line: t.line });
        continue;
      }
    }
    top.push(parseStmt());
  }
  return { funcs, top, indexNames };
}
