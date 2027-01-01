# Compare mode

Route `/compare` (header link "Compare"). It is not one of the 32 solver pages in the menu.

How it works
- `src/modules/compare/families.ts` runs the real solvers for eight problems (sorting, searching, page replacement, disk, CPU, memory, string matching, Fibonacci) and reduces each step to a common shape: action, explanation, a picture frame, counters and a running cost. `lanes.ts` holds the shared types and the verdict.
- `ComparePage.tsx` runs one `useExecution` over the longer of the two runs. A shorter run stays on its last step and shows "finished".
- The "Work so far" chart plots comparisons plus swaps/writes at every shared step. The verdict compares the final totals.
- Layout: two columns from 768 px up, one above the other below that (phones).

Adding a family: add an entry to `FAMILIES` in `families.ts` (fields, examples, and a `build` that returns a `Lane`). The page needs no change.

Tests: `src/modules/compare/__tests__/` and `tests/e2e/compare.spec.ts`.

Algorithm A and B are always different: choosing the same one on both sides moves the other side.

Problems (14): sorting, searching, page replacement, disk scheduling, CPU scheduling, memory allocation, string matching, graph search, shortest paths, spanning trees, hash tables, trees (BST vs AVL), knapsack, Fibonacci.
