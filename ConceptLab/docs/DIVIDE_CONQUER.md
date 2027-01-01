# Divide and conquer page

Route `/algorithms/divide-conquer`. Three algorithms drawn as a recursion tree (`visualizers/recursion/RecursionTree`):

- **Fast power**: base 2–9, exponent 0–15. One recursive call per level.
- **Maximum subarray**: up to 10 numbers from −99 to 99. Splits in the middle; the best sum is the larger of the two halves and the best crossing the middle.
- **Counting inversions**: up to 10 numbers. A merge sort that counts, for every number taken from the right half, how many numbers were still waiting on the left. Equal numbers are not inversions. The list on the page becomes sorted as ranges are merged.

The tree shows waiting, running and finished calls, with each answer once the call returns. The list shows `lo`, `mid` and `hi` of the running call.


## Added in 0.22.0: closest pair and Karatsuba
Modelled on the owner's Python "Divide and Conquer Visualiser" (closestPair.py, karatsuba.py and app.py).

**Closest pair of points** (`closest.ts`, `ClosestPlot.tsx`): 2 to 40 points, typed as `x y` lines or generated (spread out, clustered, nearly on a line; seeded, so repeatable). The picture shows the current part (blue band), the dividing line (dashed), the strip within d of the line (orange band and points) and the best pair so far (red). "Zoom to the current part" narrows the x range to the part being solved. The **magnifier** (a circular lens that follows the mouse or finger, mouse wheel or the − and + buttons change the zoom) works on the plot. The last step adds a close-up of the closest pair. Steps: divide at the median x, base case (3 points or fewer are compared pair by pair), combine (strip check). Answer checked against brute force.

**Karatsuba** (`karatsuba.ts`): whole numbers up to 9 digits (so the C++ `long long` holds the product). Settings: base-case size (1, 2 or 4 digits) and levels shown (2, 3 or 4; deeper calls are computed but shown as one step, as in the Python app). Each call shows split, the three sub-calls (ac, bd, (a+b)(c+d)) and combine, with the calculation written out in a box, and a call tree.

**All five algorithms** now show a table of calls and base cases per level (for Karatsuba also the widest number on each level), and a check against a simple method: brute force (closest pair), ordinary multiplication (Karatsuba), repeated multiplication (power), Kadane (maximum subarray) and pair counting (inversions).

Testing: C++ listings were compiled and compared with the page on 3,000 random point sets and 3,000 random number pairs, 0 mismatches. Deliberate mistakes were caught in 3 of 3 closest-pair mutants and 2 of 3 Karatsuba mutants; the third (not padding to an even length) does not change the product, because Karatsuba works for any split point.
