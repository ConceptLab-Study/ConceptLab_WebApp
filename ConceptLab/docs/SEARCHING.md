# Searching (linear search, two pointers, sliding window)

Page: `/algorithms/searching`. Code: `src/modules/algorithms/searching/`. Binary search keeps its own page (`docs/BINARY_SEARCH.md`).

One page, three patterns. Each algorithm keeps its own inputs when the student switches between them.

| Algorithm | Problem | Input | Time | Needs sorted list |
| --- | --- | --- | --- | --- |
| Linear search | Find the first index of a target | List and target | O(n) | No |
| Two pointers | Find two items (different positions) that add up to a target | Sorted list and target sum | O(n) | Yes |
| Sliding window | Find the largest sum of k neighbouring items | List and window size k | O(n) | No |

## Files

| File | Purpose |
| --- | --- |
| `solver.ts` | Three trace functions, their state types, C++ code, the registry text (rule, shortcut, mistake). No React. |
| `SearchingPage.tsx` | Algorithm buttons, inputs, per-algorithm examples, the existing `ArrayStrip`, counters, C++ code, explanation, playback, complexity. |
| `__tests__/solver.test.ts` | 21 solver tests. |
| `__tests__/page.test.tsx` | 12 page tests. |
| `tests/e2e/searching.spec.ts` | 6 browser tests. |

No new visualizer was needed: the page reuses `ArrayStrip` unchanged. Pointer captions are `i` (linear), `L` and `R` (two pointers, joined as `L/R` if they meet) and `S` (window start) and `B` (best window start), joined as `S/B` when they coincide.

## State of each trace

- Linear: `values`, `target`, `index`, `status`, `foundIndex`, `comparisons`.
- Two pointers: `values`, `target`, `left`, `right`, `sum` (null until computed in this round), `status`, `pair`, `rounds`.
- Sliding window: `values`, `k`, `start`, `end`, `sum`, `best`, `bestStart`, `status`, `slides`.

None of the algorithms changes the list, so every step shares one `values` array (no copying, unlike sorting). That is why the solver limit is 10,000 items while the page accepts 60.

## What the tests check

- **Linear:** matches `indexOf` (first match) and the comparison count (`index + 1`, or `n` for a miss) on every list up to length 5, with 6 targets each (over 5,000 cases); exact line sequences for a hit, a miss and an empty list; trace invariants; a 10,000-item list.
- **Two pointers:** matches a brute-force pair search on every sorted list up to length 6 with values 0 to 4 and 11 targets (over 5,000 cases); any returned pair has `left < right` and really adds up to the target; at most `n − 1` rounds; the pointers only ever move towards each other; the sum on each step equals `a[left] + a[right]`; exact line sequences; unsorted input is rejected with the offending pair named; negatives, decimals and a 10,000-item list.
- **Sliding window:** matches brute force, including which window wins a tie (the earliest), on every list up to length 6 with values −2 to 2 and every k (over 20,000 cases); on every step the window has k items and its running sum equals the real sum; the best sum never decreases; k = 1, k = n, one item, all negatives, ties, decimals (no floating-point noise in the text); invalid k (0, 1.5, NaN, larger than the list, empty list); a 10,000-item list.
- **Page:** the opening state, stepping with cells, pointers, counters and highlighted C++ line in sync, going back, found and not-found endings, empty list, duplicates, L and R movement, fading, the sort button, the window and best window, ties, switching algorithms keeps each one's inputs, bad input messages, the 60-item limit, play and pause.

## Limits

- The page accepts 60 numbers; the solver 10,000.
- Numbers only. Linear search is not offered for text.
- Two pointers finds one pair (the one the pointers reach first), not all pairs, and does not handle three-sum or "closest sum".
- Sliding window only does "largest sum of k neighbours" with a fixed k. Variable-size windows (longest substring without repeats, smallest subarray with a given sum) are not covered.
- The best window is drawn with the existing pale "done" colour, which is subtle next to the dark current window. The `B` caption and the counters make it clear, but a stronger colour would help.
- The C++ listings (`linearSearch`, `twoSum`, `maxWindowSum`) were compiled and checked against brute force before use, like the sorting ones. They compare `double` values with `==`, as the trace does.
- Linear search is shown with a step on the loop header for every index (so it takes 2n + 1 steps for a miss). Sliding window never shows its second loop header as its own step.
