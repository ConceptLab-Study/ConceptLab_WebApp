# Your own algorithm

Page: `/algorithms/custom`. Code: `src/modules/algorithms/custom/`.

## How it works
1. `lexer.ts` turns text into tokens (comments, `#include` lines and `using namespace` are skipped).
2. `parser.ts` builds a small syntax tree. Types are only used to decide integer or decimal behaviour.
3. `interpreter.ts` walks the tree and records one **step** per statement (line, short action, explanation with current values, a copy of every variable, which names and array cells changed).
4. `CustomPage.tsx` draws the steps with the shared playback controls, code viewer and array strip.

There is no `eval` and no `new Function` anywhere. Nothing the user types is ever executed by the browser as code.

## What is supported
Variables of type int, double, bool, string, auto, let, var, const; arrays (`int a[5]`, `vector<int>`, nested vectors, JS `[ ]`); if/else, for, while, do-while, for-each (`: ` and `of`); functions, recursion, `main()`; `swap`, `min`, `max`, `abs`, `pow`, `sqrt`, `floor`, `ceil`, `round`, `log`, `exp`, trig; `.size()`, `.length`, `.push_back()`, `.push()`, `.pop_back()`, `.pop()`, `.back()`, `.front()`, `.empty()`, `.clear()`; `cout << ...`, `print(...)`, `console.log(...)`.

Code outside functions runs top to bottom. If there is a `main()` it runs last. A file with only functions asks the reader to add a call.

## Limits
2,000 steps, 400,000 operations, 200 nested calls, 500 items per array, 4,000 printed characters, 6,000 characters of code.

## Optional AI (switched off)
Hidden by `AI_ENABLED = false` in `ai.ts`. Set it to `true` to show it again. It is not ready for readers yet.

`ai.ts` sends the code and the reader's own key straight to the AI service from the browser. The system prompt asks only for a rewrite into the supported subset with the same logic and no bug fixing. The result is placed in the editor so the reader can check it, and the interpreter runs it. The AI is never the source of any step or answer. No key or code goes to ConceptLab, which has no server. The key is kept in `sessionStorage` (tab only), or `localStorage` if the reader ticks "Remember".

Not yet tried against the live service. Unit tests use a pretend network.

## Tests
`__tests__/interpreter.test.ts` (14), `ai.test.ts` (3), `CustomPage.test.tsx` (5), `tests/e2e/custom.spec.ts` (4).
