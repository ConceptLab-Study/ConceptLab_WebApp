# Binary search module

Location: `src/modules/algorithms/binary-search/`. Page: `/algorithms/binary-search`.

## What it does

Searches a sorted list of numbers for a target by repeatedly checking the middle of the remaining range, and records every step. The list may contain negatives, decimals and duplicates. The UI accepts up to 100 numbers. The solver accepts up to 1,000,000.

## C++ code and line numbers

The page shows this C++ function next to the animation, and highlights the line that is running.

```cpp
 1  int binarySearch(const vector<double>& a, double target) {
 2      int low = 0, high = (int)a.size() - 1;
 3      while (low <= high) {
 4          int mid = (low + high) / 2;
 5          if (a[mid] == target)
 6              return mid;
 7          else if (a[mid] < target)
 8              low = mid + 1;
 9          else
10              high = mid - 1;
11      }
12      return -1;
13  }
```

## Which steps are recorded

| Moment | Steps (code lines) |
| --- | --- |
| Start | set low and high (2) |
| Each loop pass | check range (3), compute mid (4), compare with target (5) |
| Target found | return mid (6) |
| Mid too small | compare less (7), move low (8) |
| Mid too big | compare less, which is false (7), move high (10) |
| Range empty | check range, which is false (3), return -1 (12) |

Line 9 (`else`) has no step of its own. When the middle value is too big, the highlight goes from line 7 to line 10.

## Results

| Input | Result |
| --- | --- |
| `[2,5,8,12,16,23,38,56,72,91]`, target 23 | Found at index 5 (4 looks) |
| same list, target 40 | Not found |
| `[1,3,5,7,9]`, target 7 | Found at index 3 in 10 steps, lines 1, 2, 3, 4, 6, 7, 2, 3, 4, 5 |
| `[1,3,5,7,9]`, target 4 | Not found, 3 looks and 6 comparisons |
| empty list | Not found, 3 steps |
| duplicates `[1,2,2,2,3]`, target 2 | Found. Which of the equal items is reported is not specified |

## Input rules

- The list must be sorted from smallest to largest. Equal neighbours are fine. When it is not, the page names the first pair out of order and offers **Sort the list for me**. The solver throws an error with the same message.
- Every list value and the target must be a finite number.

## Memory design

Binary search never changes the list, so every step refers to the same array instead of copying it. A test checks that the first and last steps share one array. This keeps memory small even for a long list, unlike the bracket stack, which has to be copied.

## Counters

- **Looks** (`iterations`): how many times mid was computed. At most ⌊log₂ n⌋ + 1.
- **Comparisons**: `a[mid] = target` and `a[mid] < target` each count once when they are evaluated.

## How the page draws it

Cells outside [low, high] are faded. The middle cell is dark teal while it is still inside the range, and is faded together with its half once `low` or `high` moves past it. `L`, `M` and `H` labels sit under the cells. When two or three pointers sit on the same cell they are joined, for example `L/M/H`. When the range is empty no pointer is shown and every cell is faded.

## Tests

- 15 solver tests: answers (middle, ends, single item, missing values, empty list, negatives, decimals, duplicates), exact line sequences, how low, mid and high change, counters, input checks, result descriptions, a 100,000-item list, the iteration bound.
- An exhaustive check of all 462 sorted lists of length 0 to 6 over the values 0 to 4, with every target from −1 to 5 (3,234 searches). Each one is compared with a plain "is it in the list" check, and every step must satisfy these rules: the line is valid, only the last step has a final status, the range never grows, mid is inside the list, the target stays inside the range until it is found, and the number of looks never exceeds ⌊log₂ n⌋ + 1.
- 12 page tests: opening state, stepping with pointers and counters and fading in sync, the middle cell highlight, combined pointer labels, found and not-found endings, unsorted input with the sort button, bad input messages, empty list, new input resets to step 1, play and pause, complexity text.
