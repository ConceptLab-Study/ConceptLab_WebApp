# Dynamic programming page

Route `/algorithms/dp`. Ten algorithms: 0/1 knapsack, unbounded knapsack, subset sum, rod cutting, longest common subsequence (LCS), edit distance, coin change, longest increasing subsequence (LIS), matrix chain multiplication and minimum-sum grid path.

## What it shows
A table filled one cell per step (teal = being filled, amber = the cells it is built from, green = traceback path at the end). The explanation spells out the numbers, and the code panel highlights the matching line of the C++ function. The last step walks back through the table and lists the actual answer.

## Tie-breaking in the traceback
- Knapsack: item i was taken when `dp[i][w] != dp[i-1][w]`.
- LCS: on a match go diagonally; otherwise go up when `dp[i-1][j] >= dp[i][j-1]`, else left.
- Edit distance: prefer a free diagonal copy, then replace, then delete, then insert.
- Coin change, unbounded knapsack: the first coin or item (in the order typed) that reaches the best value.
- Subset sum: if the cell above is also 1 the number is not used, otherwise it is.
- Rod cutting: the smallest first piece that reaches the best revenue.
- LIS: the earliest predecessor that gives the longest length; the answer ends at the first position with the largest value.
- Matrix chain: the first split that reaches the lowest cost.
- Grid path: from the corner, go to the cheaper of the cell above and the cell to the left (above on a tie).

## Files
`solver.ts` (traces, limits, listings), `DpPage.tsx`, `visualizers/tables/DpGrid.tsx`, tests in `__tests__/`.

## Limits
Knapsack: 6 items, weights 1–20, values 0–99, capacity 0–20. Strings: 12 printable ASCII characters. Coins: 6 coins of 1–50, amount 0–40. Subset sum: 6 numbers of 1–99, target 0–40. Rod: up to 12 prices of 1–99. LIS: 10 numbers of −999 to 999. Matrix chain: 7 dimensions (6 matrices) of 1–99. Grid: up to 5 × 5 of 0–99.
