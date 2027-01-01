# Sorting (six algorithms, one page)

Page: `/algorithms/sorting`. Code: `src/modules/algorithms/sorting/`. Bar chart: `src/visualizers/charts/BarChart.tsx`.

One page lets the student pick bubble, selection, insertion, merge, quick or heap sort, type a list of up to 30 numbers (negatives and decimals allowed), and step through the run with synchronized bars, pseudocode, counters and explanations.

## Files

| File | Purpose |
| --- | --- |
| `solver.ts` | Six algorithms, a shared step recorder, the registry of names, C++ code, complexity and properties. No React. |
| `SortingPage.tsx` | Algorithm buttons, input, examples, bar chart, counters, C++ code, explanation, playback, complexity. |
| `__tests__/solver.test.ts` | 71 solver tests. |
| `__tests__/page.test.tsx` | 14 page tests. |
| `../../../visualizers/charts/BarChart.tsx` and `.test.tsx` | The new bar chart visualizer and its 4 tests. |
| `tests/e2e/sorting.spec.ts` | 6 browser tests. |

## How the trace is recorded

Each algorithm runs for real on a working copy of the list through a small `Recorder`. The recorder owns the array and two counters, and offers `swap` and `put` (a write), which are the only ways the algorithm changes the list. `snap` records a step: C++ line, action, explanation and a full copy of the state. So the bars on screen are always the actual array at that moment.

The state of a step (`SortState`):

| Field | Meaning |
| --- | --- |
| `values` | The list after this step (a copy). |
| `active` | Indices being compared, swapped or written. |
| `done` | Finished indices. "In final place" for bubble, selection, quick and heap. "Sorted so far" for insertion and merge. |
| `range` | The part the algorithm is working on; bars outside it are faded. |
| `marked`, `markedLabel` | The pivot (quick sort) or current minimum (selection sort). |
| `held` | Insertion sort's key while larger values shift. |
| `comparisons`, `moves`, `status` | Counters and whether it is finished. `moves` means swaps, or writes for insertion and merge. |

The recorder also keeps a hidden "original position" for every value. It is not shown, but it lets the tests check which algorithms are stable.

## The six algorithms

| Algorithm | Best | Average | Worst | Extra space | Stable |
| --- | --- | --- | --- | --- | --- |
| Bubble (stops early when a pass has no swaps) | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Selection | O(n²) | O(n²) | O(n²) | O(1) | No |
| Insertion | O(n) | O(n²) | O(n²) | O(1) | Yes |
| Merge (top-down, ties taken from the left half) | O(n log n) | O(n log n) | O(n log n) | O(n) | Yes |
| Quick (last item as pivot, Lomuto partition) | O(n log n) | O(n log n) | O(n²) | O(log n) | No |
| Heap (max-heap, sift down) | O(n log n) | O(n log n) | O(n log n) | O(1) | No |

Quick sort with the last item as pivot is quadratic on sorted input; the "Already sorted" example shows this.

## What the tests check

- Every algorithm sorts the same representative lists, and matches a reference sort on all 1,900+ lists of length 0 to 7 with small values.
- Every step: line number in range, counters never decrease, indices in range, status is "running" until the last step, which is "done" with the sorted list and every index finished.
- Steps never share an array, so a later step cannot change an earlier one.
- Swap-based algorithms (bubble, selection, quick, heap) hold exactly the input's values on every step.
- Stability: stable algorithms keep equal values in order on all tested lists. Each algorithm marked unstable was also confirmed to produce an unstable result for some list (checked once while building, not kept as a permanent test).
- Where "done" means final place, each done index already holds its final value on every step.
- Known counts, for example: bubble on `[1,2,3,4,5]` makes 4 comparisons and 0 swaps; bubble on `[4,3,2,1]` makes 6 and 6; selection always makes n(n−1)/2 comparisons; quick sort on 32 sorted items makes exactly 32·31/2 comparisons; merge sort of `[4,3,2,1]` merges ranges 0–1, 2–3, 0–3 with 8 writes.
- Quick sort places each pivot with smaller values before it and not-smaller after it; heap sort starts extracting from a valid max-heap.
- Empty list, one item, negatives, decimals, duplicates, a 100-item list for all six, the 100-item limit, NaN and Infinity rejected.

The page tests check bars, counters, highlighted C++ line, pointer captions and the held key stay in sync while stepping and going back, every algorithm's C++ listing length and quick reference, bad input messages, the 30-item limit, play and pause, and that every algorithm ends with all bars done.

## Limits

- Solver limit 100 items (the trace copies the list at every step: bubble sort on 100 reversed items makes about 10,000 steps). The page accepts 30.
- Numbers only. Bar height shows the order of the values (the smallest is a short bar, not zero), so the number above each bar is the exact value.
- Merge sort does not draw its temporary left and right copies. Each write step explains which half the value came from.
- Some C++ lines never get their own step (loop headers, `swapped = true`, `i++`, `j--`, the recursive calls and closing braces). The step before or after covers them.
- The C++ listing is shown as text with a highlighted line. The page does not run it; the steps come from the TypeScript solver. See the next section.

## The C++ listings

Each listing is a complete, standard C++ function (`vector<int>&`, `swap`, recursion for merge and quick sort, a `siftDown` helper for heap sort). Before they were put in the page, all six were compiled with `g++ -std=c++17 -Wall -Wextra` (no warnings) and run against `std::sort` on 20,000 random lists, together with the searching and bracket listings (about 670,000 checks, no failures). That check program is not part of the repository. The project's tests check the TypeScript traces, and that every highlighted line is a real, non-blank line of the listing (`src/modules/algorithms/code-lines.test.ts`), but they do not compile the C++.
