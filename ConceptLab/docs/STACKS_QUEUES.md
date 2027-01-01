# Stacks and queues

Page: `/algorithms/stacks-queues`. Code: `src/modules/algorithms/stacks-queues/`.

| Algorithm | What it shows | Input | Time |
| --- | --- | --- | --- |
| Stack | `push n`, `pop`, `peek` on a last-in first-out container | Commands separated by commas, semicolons or new lines | O(1) each |
| Queue | `enqueue n`, `dequeue`, `front` on a first-in first-out container | Commands, same format | O(1) each |
| Infix to postfix | Operator stack with precedence and brackets (shunting-yard) | An expression with numbers or names, `+ - * / ^` and brackets | O(n) |
| Postfix evaluation | Operand stack, one operator at a time | Tokens separated by spaces | O(n) |

## Files

| File | Purpose |
| --- | --- |
| `solver.ts` | `parseCommands`, `tokenize`, `validateInfix`, `validatePostfix`, `traceContainer`, `traceInfixToPostfix`, `tracePostfixEval`, the four C++ listings and their line numbers. No React, no `eval`. |
| `StacksQueuesPage.tsx` | The page, built on the shared `AlgoLayout`. |
| `__tests__/solver.test.ts` | 53 solver tests. |

Visuals: `StackVisualizer` (existing), the new `QueueVisualizer` (front and rear captions, a "left the queue" box) and `ArrayStrip` for the input tokens and the output.

## Rules the solver follows

- `^` is right-associative and binds tightest, then `* /`, then `+ -`. Equal operators pop each other except `^`.
- Underflow (pop or dequeue on an empty container) is reported as a result, not an exception, so the student can see it.
- Evaluation reports division by zero and a missing operand as a result.
- Bad input is rejected with a message naming the command or token (for example `Command 4 ("top") is not known`).

## Limits

40 commands, 60 tokens. Numbers only for evaluation. Infix names (`A`, `B`) are fine for conversion but cannot be evaluated here.
