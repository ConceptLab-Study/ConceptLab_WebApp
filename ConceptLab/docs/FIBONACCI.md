# Fibonacci and memoization

Page: `/algorithms/fibonacci`. Code: `src/modules/algorithms/fibonacci/`.

| Algorithm | Idea | Largest n | Time |
| --- | --- | --- | --- |
| Plain recursion | `fib(n) = fib(n-1) + fib(n-2)`, recomputing everything | 12 | O(2^n) |
| Memoization | Same recursion, but every answer is remembered | 70 | O(n) |
| Table (bottom-up) | Fill `f[0..n]` in order, no recursion | 70 | O(n) |

The limit for plain recursion is 12 because the trace records every call (fib(12) makes 465). 70 is the largest n whose answer is still exact in a JavaScript number (fib(70) = 190392490709135).

## What the page shows

The call stack, a strip of values (memoization, table) or of call counts per value (plain recursion, where repeated work turns red), and counters for calls, additions and call depth. The textbook comparison is built in: fib(10) takes 177 calls plain and 19 memoized.

## Files

`solver.ts` (traces, C++ listings, `fibCalls`), `FibonacciPage.tsx`, `__tests__/solver.test.ts`.

## Limits

One input (n). No big-number support past 70. The call tree is shown as a stack and a count strip, not as a drawn tree.

## Call tree view (0.10.0)

Plain recursion and memoization have a "Call tree" switch. Each call is a box (waiting, running, finished with its answer, or a green memo hit that is not expanded). The solver records `nodes` in every step; drawing is the shared `RecursionTree` component.
