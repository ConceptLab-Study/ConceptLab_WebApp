# Known issues and limits

## 0.48.0
- Checked in Chromium only. Not checked: Firefox, Safari, real phones, screen readers.
- Code is below the picture, so on a short window you may have to scroll to see the highlighted line while playing.
- `DiscretePage` still lives inside the discrete maths module; move it to `components/` before a second subject uses it (`docs/ADDING_A_SUBJECT.md`).
- Six visualizers import types from a module (listed in `app/boundaries.test.ts`).
- No Content-Security-Policy header is set.
- Lessons exist only for Searching and sorting.
- Screenshots in `docs/screenshots/` show the old design.

Older notes below may describe the earlier layout and menu.

## What has and has not been checked in a browser
- The 64 browser tests in `tests/e2e/` were run in Chromium and pass. They were run with the same tests and a copy of the config that only points at a pre-installed Chromium, not with `playwright.config.ts` itself. The first run found real bugs (see the changelog for 0.3.0), which were fixed.
- Every page was looked at in screenshots: home, calculator (scientific, programmer, math tools), bracket matching, binary search, sorting, searching and the seven newest pages (not every algorithm of each), on a desktop-sized window, a 375 px wide window, and in dark mode for the algorithm pages.
- Not checked: Firefox, Safari, a real phone (only a narrow window was used), the calculator in dark mode, the unit converter tab, keyboard-only use of the whole site, and screen readers. Colour contrast in dark mode was judged by eye, not measured.
- The browser tests wait for pages to load lazily and use exact role and name locators. Because the hidden floating calculator is on every page, loose text locators such as `getByLabel('Answer')` match more than one element. Keep using `getByRole` with an exact name.

## C++ code panels
- The C++ shown next to each algorithm is text only. The page runs the TypeScript solver and highlights the matching line; it never compiles or runs the C++.
- Each listing was compiled with g++ 13 (`-std=c++17 -Wall -Wextra`, no warnings) and tested against `std::sort` and brute force on random inputs (about 670,000 checks) while it was written. The seven newest sections were checked the same way (13,392 checks against the TypeScript answers, plus five deliberately broken listings that were all caught). Neither check program is in the repository, so a future edit to a listing is only protected by the TypeScript tests, which check that each highlighted line exists and is not blank.
- The listings assume `#include <bits/stdc++.h>` and `using namespace std;`, which are not shown. The newer listings also use `using VI = vector<int>;` (shown at the top of the listing where it is needed). The search listings use `vector<double>` and compare doubles with `==`, which matches the page but is not good practice for computed decimals.
- Binary search uses `(low + high) / 2` so the code matches the explanation on screen. For arrays near `INT_MAX` elements, `low + (high - low) / 2` is the safe form.
- Some steps share a line (for example both bracket "read" steps and several quick sort steps), and a few steps highlight a line that only holds a comment (bracket matching's "skip" step).
- The code panel uses a 12 px font so the widest lines (64 characters) fit next to the animation on a 1280 px screen. On narrower screens the panel scrolls sideways inside its box.

## Bracket matching and the engine
- The trace copies the stack at every step. The UI limits input to 200 characters and the solver to 1000. Longer input would need a different way of storing the trace.
- Only `()`, `[]` and `{}` are brackets. `<>` is not, and other characters are skipped.
- The conditions `if (c == '(' ...)` and `else if (c == ')' ...)` (lines 11 and 13) are explained inside the read step and do not get steps of their own.
- When several brackets are unclosed, the result names the most recently opened one.

## Binary search
- Only numbers are supported, not text or other sortable values.
- The UI accepts 100 numbers. A longer list would need a way to show only the nearby cells.
- The `else` line (line 9 of the C++ code) is never highlighted.
- When the list has duplicates, the index reported is whichever equal item the search reaches first, not necessarily the first or last. The page does not offer "first occurrence" or "last occurrence" variants yet.
- The middle is computed as ⌊(low + high) / 2⌋. In languages with fixed-size integers this can overflow for huge lists; the safer form is low + ⌊(high − low) / 2⌋. JavaScript numbers do not overflow here, so the page does not show the difference.
- Pointer labels are joined into one text per cell (for example `L/M/H`). A richer array visualizer will be needed for sorting.
- The bracket matching, binary search, sorting and searching pages still repeat the layout code (header, quick reference, input, explanation, playback, complexity). The shared `AlgoLayout` now exists and the seven newest pages use it, but these four were not moved over, so a layout fix has to be made in two places.

## Searching
- The page accepts 60 numbers (the solver 10,000). Numbers only.
- Two pointers finds one pair that adds up to the target, not every pair, and does not do three-sum or closest-sum.
- Sliding window covers only the fixed-size "largest sum of k neighbours" problem. Variable-size windows (longest substring without repeats and similar) are not covered.
- The best window in the sliding window page uses the pale "done" colour, which is hard to tell apart from an ordinary cell at a glance. The `B` caption and the counters carry the information.
- Linear search records a line 1 step for every index, so a miss takes 2n + 1 steps.

## Sorting
- The list is limited to 30 numbers on the page and 100 in the solver, because the trace copies the list at every step.
- Numbers only. Bar heights show order, not proportion: the smallest value is a short bar, not zero.
- Merge sort does not draw its temporary left and right copies, and heap sort does not draw the heap as a tree. The array view is correct, but a tree view would help students see the heap.
- Swaps are not animated as bars sliding. A swap is two bars changing places between steps.
- The step count grows quickly: bubble sort on 30 reversed items is about 900 steps. Use the jump slider.
- Insertion and merge sort show "sorted so far" in green, which is not the same as "in its final place" for the other four. The legend changes to say which, but a student may not notice.

## Layout
- The top navigation is now an **Algorithms** drop-down menu, so it fits on a phone with any number of pages. It is a plain `<details>` element with arrow-key, Home, End and Escape movement added, not a full ARIA menu, and the panel is not tested on very small phones (under 360 px).
- On a phone, the calculator tab row scrolls sideways and the last tab ("Math tools") is cut off until the row is scrolled. There is no hint that it scrolls.
- On a phone, long lists and long bracket strings scroll inside their own box. Pointers such as `H` at the far end are only visible after scrolling. There is no "scroll to the active cell" behaviour yet.
- Each page leaves 5 rem of empty space at the bottom so the floating calculator button never covers content.

## Stacks and queues, Fibonacci, string matching
- Stack and queue commands are limited to 40 and expressions to 60 tokens. Infix names such as `A` convert fine but cannot be evaluated.
- Infix to postfix has no unary minus (`-3 + 4` is rejected) and no functions.
- Plain recursion is limited to n = 12 (465 calls) and the others to n = 70, the last n with an exact answer in a JavaScript number. The call tree is shown as a stack and a count strip, not as a drawn tree.
- String matching accepts printable ASCII only (no accents or emoji), text up to 60 and pattern up to 20 characters. Rabin-Karp uses fixed constants (base 256, modulus 101), which produces more spurious hits than a real implementation, on purpose.
- Only exact matching of one pattern. No Z algorithm, Boyer-Moore or multiple patterns.

## Operating systems pages
- CPU scheduling: at most 10 processes, arrival 0 to 50, burst 1 to 30, quantum 1 to 30. Context-switch time is zero, priorities do not age, and ties go to the process listed first. SRTF steps are one per event (a run until the next arrival or finish), while the C++ listing counts one time unit at a time, so the highlighted line jumps rather than looping.
- Page replacement: 30 references (pages 0 to 99), 1 to 8 frames. When several pages are never used again, Optimal evicts the one in the lowest frame. No Clock, LFU or dirty bits.
- Disk scheduling: conventions differ between textbooks. This page makes SCAN and C-SCAN always go to the disk end, turns or jumps only when requests remain, serves a request at the head position first, and counts the C-SCAN/C-LOOK return jump by default (it can be switched off). A course that counts differently will get different totals unless the switch is changed. 20 requests, disk size 2 to 1000.
- Memory allocation models only the splitting version (a block keeps its leftover for later processes). No fixed partitions with internal fragmentation, no freeing, no compaction, no Next Fit. 10 blocks and 10 processes, sizes 1 to 9999.
- The Gantt chart uses a fixed 22 px per time unit, so a long schedule scrolls sideways inside its box.
- The head path labels can overlap the line they belong to (for example `199` and `0` next to the jump line).

## Linked lists and trees
- Singly linked lists only (no doubly linked or circular list operations). At most 10 nodes (merge: 8 in each list). Values are whole numbers from -99 to 99, and a list may hold repeated values.
- Trees: at most 12 values, no duplicates, no deletion in AVL trees, no red-black or B-trees, no iterative or Morris traversals. Traversals, search and delete start from a tree built by plain insertion, so only AVL insert shows a balanced tree.
- Delete with two children always uses the in-order successor (not the predecessor).
- A long list or a 12-node chain is drawn at full size and scrolls sideways inside its box on a phone.
- The picture of a tree puts nodes at their in-order position, so a deep unbalanced tree is wide and sparse.
- Merge shows the merged order by arrows between the two original rows, not as one new row.
- The node ids behind the picture follow the order values were written; in a tree with repeated successor copies a value can show twice for one step (this is the real algorithm, and the explanation says so).
- The listings assume `#include <bits/stdc++.h>` and `using namespace std;`, and they never free the whole structure. The C++ cross-check program is not in the repository.

## Graphs
- At most 12 vertices and 30 edges, names of 1 to 3 characters. No self-loops and no duplicate edges (an undirected `A B` and `B A` are duplicates). Weights are whole numbers from -99 to 99.
- Vertices are always placed on a circle. They cannot be dragged, and a crowded graph can have crossing edges and weight labels that overlap (for example 14 and 15 in the textbook graph).
- On a phone the drawing is scaled down, so its text is small.
- Dijkstra and Prim use the O(V²) array versions, not a priority queue. Kruskal's sort is stable, so equal weights keep input order. Topological sort takes the lowest vertex first.
- DFS does not label edges as tree, back, forward or cross.
- A negative undirected edge is a negative cycle for Bellman-Ford (you can walk it back and forth).
- The Directed box is forced only when choosing topological sort (on) or Prim and Kruskal (off). Other algorithms keep whatever it was.
- The listings assume `#include <bits/stdc++.h>` and `using namespace std;`. The C++ cross-check program is not in the repository.

## Playback and layout (new)
- The playback position is kept when you switch algorithm or edit the input and the new trace has exactly the same number of steps as the old one, so you can land on the last step of a different algorithm. A trace with a different length always starts again at step 1. The reset happens in `useExecution` only when `total` changes. It affects every page. Pressing Reset fixes it.
- Cells now grow wider for long labels, so a row with long labels is wider than a row of single digits.
- The spacing of the newest pages (22 px Gantt units, 12 px code font, the frame table's cell size) was judged on a 1280 px desktop window and a 375 px phone window only.

## Limits by design
- Real numbers only. Complex results (for example `sqrt(-4)`) show an error.
- GCD, LCM, primality and factorisation work on whole numbers up to 9,007,199,254,740,991.
- nPr and nCr accept n up to 2000.
- Matrix results and statistics are floating point, shown to 12 significant digits.
- The floating calculator is not a modal dialog: focus moves in when it opens and returns when it closes, but Tab can still leave it.

## Possible future work
- Calculator history is stored in the browser only, so it does not sync between devices.

## Added in 0.10.0

- The call tree for plain recursion at n = 12 has 465 boxes and scrolls sideways; there is no zoom or collapse.
- The iteration table shows every row; very large graphs (30 edges) make a wide table that scrolls sideways.
- Playback position persists across algorithm switches when the new trace has the same number of steps.

## Added in 0.11.0 (dynamic programming)

- Inputs are small on purpose (6 items, capacity 20, strings of 12, amount 40) so the tables stay readable. There are no bigger sizes.
- Only the length/value is cross-checked in C++. The traceback (items, letters, operations, coins) is TypeScript only; when several answers tie, one fixed choice is shown (documented in `docs/DP.md`).
- Missing DP topics: space-optimized versions, counting the number of ways (coin change ways, grid path counts), the O(n log n) LIS, longest palindromic subsequence, partition problems.
- Coin change counts the fewest coins only, not the number of ways.

## Added in 0.12.0 (theme)

- Dark mode swaps the grey and tint scales in one place (`theme.css`). A new colour class used behind text must be added there for dark mode, or its text can become unreadable; the contrast test in `tests/e2e/theme.spec.ts` only covers the Dijkstra table and the DP cells.
- Pictures drawn as SVG (graph, trees, recursion tree) use fixed colours and look the same in both themes, so they do not follow the Light/Dark choice.
- The theme choice is stored only in this browser (local storage); it is not shared between devices.

## Added in 0.13.0

- Hashing: keys are whole numbers only (no strings), one hash function (key mod m), no resizing or rehashing, no double hashing.
- Banker's: at most 5 processes and 3 resource types, one fixed scan order, and the request algorithm handles one request at a time.

## Added in 0.14.0

- Paging: one level only (no two-level or inverted page tables), no page replacement inside this page (see Page replacement), a TLB with FIFO replacement only, no address-space identifiers, no dirty or protection bits.
- Segmentation: no segmentation with paging, no growth direction for the stack, no protection bits.
- Synchronization: only semaphores (no monitors, condition variables or spinlocks), one producer and one consumer, no readers-writers or sleeping-barber, and a schedule must be typed by hand (no random or fair-scheduler button).
- The synchronization C++ listings are not compiled and checked against the solver; the solver is tested with invariants instead.

## Added in 0.15.0

- Descriptive statistics: one quartile rule only (median of halves); no choice of method, no percentiles, no histogram or frequency tables, no grouped data, no weighted mean, geometric or harmonic mean, MAD or coefficient of variation, no Spearman or Kendall correlation.
- Up to 30 values and magnitudes up to 9999; results are shown rounded to 4 decimals.
- The statistics plots use a fixed light panel in dark mode.
- Dot plots stack repeated values only up to the height of the panel; very many equal values can run off the top.

## Added in 0.16.0

- All statistics plots (including the new ones) use a fixed light panel in dark mode, with untidy axis ticks on some ranges.
- Probability: counting is limited to n ≤ 20; the C++ listing uses 64-bit integers, so n^r above 2^64 overflows there (the page itself is exact). Joint tables are at most 4 by 4. Combinations with repetition are shown on the page but are not in the listing.
- Distributions: the CLT page is a simulation with a fixed seed, not an exact result. Quantiles use bisection (about 1e-8). Binomial n is limited to 100.
- Estimation: Wald and Wilson only (no Agresti-Coull or exact Clopper-Pearson); no intervals for a difference of means or proportions; no bootstrap.
- Hypothesis testing: no exact tests (Fisher, binomial), no non-parametric tests here, no multiple-comparison correction, no confidence interval beside the test; the chi-square tests need expected counts of about 5 or more (the page warns).
- Regression and ANOVA: at most two predictors; no model selection, no interaction terms, no residual plots beyond the scatter, no post-hoc tests (Tukey) after ANOVA, no two-way ANOVA; the F p-value is 1 − CDF so values below about 1e-15 show as 0.
- Advanced: rank tests use the normal approximation with no tie correction in the standard deviation and no exact small-sample tables; MLE for four families only, none for models without a closed form; Bayesian updating is beta-binomial only; Markov chains have at most 5 states and no classification of states (transient, periodic) beyond the unique-stationary check.
- Bayesian network: true/false variables only, at most 6 nodes and 3 parents per node; exact inference by enumeration only (no variable elimination, sampling or learning); the d-separation test answers for one pair at a time.
- The synchronization listings (0.14.0) are still invariant-tested only; every 0.16.0 listing is compiled and cross-checked.

## Added in 0.17.0

- The playback bar is fixed to the bottom of the window, so it covers a strip of the page while you scroll (a spacer keeps the last lines reachable). On a narrow phone it takes about two rows.
- The arrow keys, Space, Home, End and + / - work only when focus is not in a field, a menu or the calculator.
- The palette change covers the site pages, header, footer and cards. The algorithm pages still use the older grey and teal styling inside their own panels (inputs, reference boxes), and the fixed light plot panels from earlier rounds are unchanged.
- The subject accent colours use CSS `light-dark()`, which needs a browser from 2024 or later; older browsers show no accent colour.
- The About page has the creator's name and role only; links and a longer bio are empty until filled in `app/siteInfo.ts`. There is no contact form.

## Added in 0.20.0 (Your own algorithm)
- The beginner guides are written by hand, one per page. The step wording on older pages was reviewed but not rewritten line by line; if a step still feels thin, report the page and step.
- Only a subset runs: no pointers, classes, structs, maps, sets, templates, `cin`, `printf`, arrow functions or JavaScript objects. Scalar references (`int& x`) behave like copies.
- Integer overflow is not simulated. Whether `/` cuts off the fraction is decided from declared types (int versus double), so unusual mixes with `auto` or untyped JavaScript variables can differ from a real compiler.
- Characters are one-letter texts; arithmetic on them works only in simple cases.
- Limits: 2,000 steps, 500 items per array. Highlighting of changed cells is only drawn for one-dimensional arrays.
- The AI converter was only tested with a pretend network. The default model name may need changing in the Model box if the service renames it. The AI can still make mistakes, which is why the converted code is shown for the reader to check.
- A key saved with "remember" sits in this browser's local storage in plain text.
- No breakpoints, no editing while stepping, no watch expressions.

## Added in 0.19.0

- The three Mathematics pages no longer show code or step-by-step playback (by request). The C++ listings and traces still exist in `solver.ts` and `code.ts` but are not reachable from the page.
- Maths solutions are numeric where the maths is numeric: integrals, limits, roots and critical points are decimals (6 significant digits), not symbolic closed forms. Equation text comes from the parsed formula, so `2 * x` is shown as `2 · x`, not simplified.
- The solution page is white "paper" in both light and dark theme on purpose (keeps the notation readable).
- Frequency tree: at most 3 branch levels, 30 branches, 16 final branches; labels are matched by name anywhere on a path (case-insensitive), so a label that appears on several branches (like "Positive") counts all of them; the same label twice on one path is treated as one. Its C++ listing was not cross-checked against compiled C++.
- The tree step on the Joint view is skipped for tables larger than 3 × 3 (more than 20 boxes); permutations and combinations have no tree.
- Only Mathematics uses the textbook layout. Statistics pages still use the step-through view.

## Added in 0.18.0

- Symbolic derivatives come from mathjs (checked formulas only); integrals are numeric, not symbolic. Formulas are limited to 100 characters and a short list of functions.
- Numeric limits, derivatives and roots are estimates (h down to 1e-6, tolerance 1e-12 at best), not proofs.
- Surfaces are shown only from above as heat maps; there are no 3D plots, no contour lines (only shading) and no vector fields yet.
- Critical points and Lagrange solutions are found from a 7 × 7 grid of starting points inside a box, so a solution in a very small region can be missed. Lagrange handles one constraint in two variables.
- The function graph clips huge values near asymptotes to keep the picture readable, so tall spikes are cut off.
- Linear algebra: matrices up to 6 × 6; eigenvalues only for 2 × 2 and 3 × 3; complex eigenvectors are not shown; eigenvectors and Gram-Schmidt use decimals with a tolerance of about 1e-7.
- The C++ fraction listings use `long long`, which overflows for large entries (the page itself uses BigInt and does not). The cross-check used small integers only.
- One mutant of the critical-points listing (a sign in the Newton step) was not caught by the cross-check because it changes only how fast the iteration converges, not the points it finds.
- Only the 2 × 2 elimination page and the 2 × 2 eigen page draw a picture; other linear algebra pages show tables.


## Added in 0.21.0 (Report a problem, Install)
- Sending has only been tested with a pretend network. It has **not** been tried against the live Web3Forms service because no access key exists yet.
- The checks catch careless and automatic junk, not wrong or untrue reports. A determined person can write a sensible-looking fake report; the limit is five a day per browser, and clearing site data resets it.
- The Web3Forms free plan has monthly limits; a flood of reports could hit them. The key is visible in the site's code by design.
- The step is read from the on-screen "Step n of m" text; pages without a playback bar (the Mathematics pages) leave it empty and the reader types it.
- The report does not include the numbers typed into the solver; the reader is asked to describe them.
- Install: there is no offline mode (no service worker), so the installed app still needs internet. iPhone browsers other than Safari cannot add to the home screen. The header buttons show only icons below 640 px.
- Install and report buttons were checked in Chromium only, not on a real Android phone or iPhone.

## Added in 0.22.0 (Closest pair, Karatsuba)
- Closest pair takes at most 40 points and Karatsuba at most 9 digits, so every step can be drawn. The Python app handles thousands of points and 20,000-digit numbers but only draws the top 3 levels; the page here is for learning, not for benchmarking.
- The call tree for Karatsuba with the base case set to 1 digit can have up to about 40 boxes on screen at 3 levels shown; on a phone it scrolls sideways.
- The magnifier lens shows the picture enlarged around the pointer; it does not enlarge axis labels. On touch screens it follows a finger drag, which also blocks page scrolling while the magnifier is on.
- The closest-pair plot has a light background in dark mode too, on purpose, so colours stay readable.
- Other algorithm pages do not have this per-level table, check line or call-tree view yet; only Divide and conquer does.

## Added in 0.23.0 (Compare mode, report button)
- Both sides step together by step number. A step is one thing the algorithm does (a comparison, a swap, a write), and the algorithms record different amounts per step, so the chart counts comparisons plus moves rather than steps.
- Sorting compare takes at most 40 numbers. Searching puts the list in order first; if you want to see binary search refuse an unsorted list, use the Binary search page.
- "Work" adds comparisons and swaps/writes with equal weight. Real running time depends on the machine; this counts operations only.
- The report form without a key opens Gmail, so it needs a Gmail sign-in on the reader's device and a browser that allows pop-ups; the reader must still press Send there. Not tested in a real browser with a real Gmail account.
- Compare mode was checked in Chromium at 1280 and 360 px, not on a real phone.

## Added in 0.23.1 (limits at infinity)
- The limit at infinity is read from six sample points (10 to 10^6), not proved. A function that settles very slowly (for example x^(-1/4)) can be reported as having no limit, and one that grows very slowly (such as ln x) is called infinite because it keeps rising past 10.
- Functions that overflow at large x (exp(x) at 10^6) are treated as growing without bound.

## Added in 0.24.0 (more Compare problems)
- CPU scheduling compare uses average waiting time only; turnaround and response times are shown in the answer line but do not decide the verdict. Priority needs a third number on each line, and the examples include it.
- Memory allocation compare decides by processes left unplaced only; leftover fragments are shown but not scored.
- String matching counts Rabin-Karp's hash checks and character checks together; this is not the same kind of work as a KMP character comparison, so the verdict compares counts, not time.
- Fibonacci compare allows n up to 12 because plain recursion is limited to that.
- Page replacement shows only the latest six references in the table to fit a phone; the counters cover all of them.

## Added in 0.25.0 (more Compare problems)

- Graph search compares "most vertices held in the waiting list at once", which depends on the graph's shape; neither of BFS and DFS is better in general.
- Shortest-path and spanning-tree comparisons count edges looked at, not running time.
- The tree comparison inserts values only; searching and deleting are not compared.
- Knapsack comparison needs a capacity of 20 or less and whole numbers; unbounded can only equal or beat 0/1, so it always "wins" or ties.
- Other DP problems (LCS, edit distance, coins) have no second algorithm on this site, so they are not in Compare.
- Not tested on a real phone.

## Added in 0.26.0 (code languages, sharing, saving)

- The Python view is translated automatically, not hand-written. Roughly 60% of the C++ listings get one; the rest (structs with methods, lambdas, brace initialisers, iterators, sets, maps, priority queues, merge sort and a few others) show a "not ready yet" note and keep the C++. The pseudocode view works for all of them.
- The Python output was run against brute force for about 25 listings (sorts, searches, DP, BFS, Dijkstra, BST, linked list, postfix); the others are checked only for valid Python syntax and shape.
- Pages that mostly have no code panel (Mathematics, statistics) have no switch.
- A share link restores typed boxes, choices and the playback step. It finds fields by their label, so a renamed label breaks old links, and it waits up to about 2.4 s for the page to load. Other state (dragged graphs, canvas edits) is not carried.
- Link previews only work from the per-page HTML files the build writes, and need a real address in the `SITE_URL` variable. The preview picture is one generic card for every page.
- "Print or save as PDF" uses the browser's print window; there is no PNG export.
- Saved pages live in this browser only; they do not follow the person to another device.
- Not tested on a real phone.

## Added in 0.27.0 (function graphs, put in order, practice)

- Function graphs: up to four formulas in x only (no y = ..., no implicit curves, no parametric curves). Roots, peaks and meeting points are found from sign changes on a 2,000-point grid inside the visible x range, so a double root (a curve that only touches zero), a root outside the view, or two curves that only touch can be missed. Values are accurate to about four decimals. Vertical asymptotes are detected by a sign change plus a big jump; an unusual curve can show a joining line or a gap in the wrong place. There is no drag or wheel zoom; the buttons and the four limit boxes do the job.
- Put in order: ten short programs, written for this page. Lines move with the up and down buttons (no dragging). Lines that are identical in text count as interchangeable. Python or pseudocode versions are not offered here.
- Practice: questions come from real runs of the built-in interpreter, so the answers are right, but only the ten programs above are used and "which line runs next" options are drawn from lines of the same program. Typed answers accept a number, true or false, or a list with commas.
- The ten programs and their decoys are run in the interpreter by the tests, and every decoy is checked to give a wrong answer.
- The playback position is still kept when two traces have the same number of steps (see "Playback and layout" above); it was left as it is because fixing it means changing every page.
- Keyboard: Home and End jump to the first and last step; plus and minus change the speed; the Algorithms menu has arrow-key movement.

## Added in 0.47.0 (lessons)

- Only one subject (Searching and sorting, eight lessons) is written so far; the other subjects follow one at a time.
- The lesson pictures are rows of cells (arrays); lessons on graphs, trees, geometry and circuits will need their own pictures or a link to the visualizer.
- Lessons are not yet in the search box (Ctrl/Cmd+K); they are reachable from the Lessons menu link, the lesson list and the Previous/Next links.
- No progress tracking ("mark as done") yet.
- Not yet tested on a real phone or with a real screen reader.

## Added in 0.46.0 (more geometry)

- Closest and farthest pair try every pair (up to 8 points); the faster divide-and-conquer closest pair lives on the Divide and conquer page.
- The line sweep counts only horizontal-with-vertical crossings; overlapping parallel segments are not counted, and diagonal segments are rejected.
- Circle topics use whole-number centres and radii (1 to 15); the circle through three points reports decimals to 4 places.
- The centroid assumes a simple polygon (edges not crossing); for concave shapes it can lie outside the shape.
- Not built: rotating calipers, polygon triangulation, Voronoi diagrams, 3D, clicking points on the drawing.
- Not yet tested on a real phone or with a real screen reader.

## Added in 0.45.0 (geometry)

- Points are whole numbers from -20 to 20, at most 8 corners (10 points for the hull). No decimal coordinates, no circles or curves.
- The area, convexity, point-in-polygon and Pick topics assume the polygon's edges do not cross each other; they do not check this (only duplicate corners are rejected). The convexity test can say "convex" for a star-shaped path whose turns all go one way.
- The drawing is a small fixed-size picture; it cannot be dragged or edited, and the points are typed, not clicked.
- Not built: closest pair as its own topic (it exists on the Divide and conquer page), line sweep, rotating calipers, circle topics, 3D, triangulation.
- Some listings use pairs, lambdas and library calls that do not translate to the Python view; pseudocode works.
- Not yet tested on a real phone or with a real screen reader.

## Added in 0.44.0 (neural network basics)

- The network is fixed at 2 inputs, 2 hidden sigmoid neurons and 1 sigmoid output, trained on one example at a time (up to 5 steps); no multi-example training, no softmax output layer inside the network, no momentum or Adam.
- The curve topic only handles bowl-shaped curves a·x² + b·x with a > 0.
- Several listings use library calls and arrays that do not translate to the Python view; pseudocode works.
- Not yet tested on a real phone or with a real screen reader.

## Added in 0.43.0 (AI and machine learning basics)

- Small data only: at most 8 to 14 values per topic, so every number can be followed. These pages teach the method; they are not a machine-learning library.
- k-means starts from the first k points (not random), so the same data always gives the same groups; real programs vary the start.
- Gradient descent and logistic regression stop with a message if the numbers blow up (learning rate too big); the logistic page has no stopping rule other than the step count.
- Decision tree page searches one feature and two classes (A and B) only; naive Bayes uses two yes/no features and two classes.
- Numbers are shown to 4 decimals in the explanations; the exact values are kept internally.
- Some of the eight listings (brace initialisers, lambdas, maps) do not translate to the Python view; the pseudocode view works.
- Not yet tested on a real phone or with a real screen reader.

## Added in 0.42.0 (accessibility audit, saving steps)

- The axe check covers what a program can detect (about a third of accessibility problems). It does not test with a real screen reader, keyboard-only use of every control, zoom to 200 %, or reading order; those are still unchecked.
- Making scrolling areas focusable adds tab stops (one per array strip, queue, stack or working table). A tab stop on a strip that does not overflow is harmless but extra.
- The Python view says "not available" for 114 of 244 listings. The causes, by number of listings: brace initialisers such as `{a, b}` or `return {x, y}` (70, mostly the statistics, maths, graph and operating-system pages), iterators (17), structs with methods (17), unknown declarations (17), `++` or `--` inside an expression (15), unusual for loops (14), C++ library calls (11), sets and maps (8), lambdas (7). Pseudocode works for all of them. Translating these safely means a much larger translator and checking each result against the C++, so it was not attempted.
- Saving steps writes plain text only (no tables or pictures) and exists only on the pages built on the shared framework, not on Sorting, Searching, Graphs, DP, Trees and the older pages.

## Added in 0.41.0 (complex numbers and equations)

- Complex numbers are typed as a+bi (j also works); polar input such as 5∠30° is not accepted, and there are no complex sin, cos or matrix functions. The scientific tab still gives "Result is not a real number" for complex results.
- Powers must be whole numbers from -100 to 100; roots 1 to 12. The natural log shows the principal value only.
- Polynomials: degree 3 at most (no quartic). Repeated roots are reported once with a note, and a triple root is accurate to about 4 digits because of rounding.
- Linear systems: 2 to 4 equations, square only; results are decimals (12 significant digits), not fractions. No step-by-step elimination is shown.
- Numerical solver: real solutions only, found by scanning 4,000 points of the range and bisecting; two solutions closer together than about a 4,000th of the range can be missed, and a double root is only caught when the curve touches zero cleanly. Jumps such as 1/x at 0 are not reported as solutions. Equations with other unknowns (y, z) are not supported.
- "0x" is read by math.js as a hexadecimal prefix, so write 0*x if you type a zero coefficient.

## Added in 0.40.0 (more operating systems)

- New page `/algorithms/os-more`. Limits: page strings up to 14 pages (digits 0 to 9) and 5 frames; Next Fit up to 6 holes and 6 requests; buddy memory 16, 32 or 64 with minimum block 4 and up to 10 operations; queue topics up to 5 processes.
- NRU: R bits are cleared after every N references (N chosen by the user); a new or hit page gets R = 1; ties go to the first frame. Write-backs are counted but not drawn.
- Clock sets the use bit of a newly loaded page to 1 (some textbooks leave it 0); the page strings with fewer than F distinct pages never move the hand past empty frames.
- Next Fit shrinks the hole in place (no separate split-off hole), as the First/Best/Worst Fit page does.
- Buddy system: requests are rounded up to 4, 8, 16, ... ; a free in the operations list is written as a negative request number (-2 frees the second request). A failed request cannot be freed. The memory is a strip of 4-unit cells, not to scale for sizes under 4.
- Multilevel queues: a new arrival interrupts a lower queue at its arrival time; the interrupted process goes to the back of its own queue and starts a new quantum later. Arrivals at the same instant as a quantum end enter the queue before the demoted process. No aging, so background jobs can starve. Only three levels (feedback) or two (fixed).
- Round Robin with switch cost: all processes arrive at time 0; the switch time is charged whenever the next process differs from the last one that ran, never before the first process.
- No Python view for the new listings. Not tested on a real phone.

## Added in 0.39.0 (more dynamic programming)

- New page `/algorithms/dp-more`. Limits: coin change at most 4 coins (1 to 20) and amount 15; knapsack at most 5 items, capacity 15; LCS and word break texts up to 8 and 12 letters; palindrome text up to 9 letters; partition at most 6 numbers with total 40; LIS 10 numbers; Kadane 12 numbers.
- The table can only highlight a whole row, so the current cell is marked with a play sign in the palindrome table and written in the step text for the others.
- The one-row knapsack and two-row LCS give only the value, not the chosen items or the common subsequence (the page says so). The partition and palindrome topics do read the answer back.
- Letters must be a to z (upper case is turned into lower case). Word break accepts up to 5 words of up to 6 letters; the answer shows one valid split, not all of them.
- Not tested on a real phone.

## Added in 0.38.0 (more graph algorithms)

- New page `/algorithms/graph-methods`. Limits: 12 vertices and 30 edges as on the Graphs page; Floyd-Warshall at most 8 vertices (so the table fits), bridges at most 10, A* grids at most 7 by 9.
- Vertices are drawn on a circle (not draggable). Edge labels show only the weight or capacity; flow, distances and parents are in the table under the picture.
- Floyd-Warshall shows one table per round, not every single cell comparison; changed cells are marked with *. It reports a negative cycle but does not list the cycle.
- Max flow shows flow and room left per edge in a table; paths are shown by colour on the drawing and named in the step text. Only Edmonds-Karp (shortest path) is built, not Dinic or push-relabel. The minimum cut is described in the final step.
- A* uses 4-way moves, cost 1 per step and the Manhattan distance; ties go to the smaller h, then the first cell in row order. The route is marked on the grid but the C++ listing returns only its length and the number of cells expanded.
- Dijkstra with a heap needs weights of 0 or more. The queue is shown sorted (smallest first) although inside it is a heap. Prim with a heap starts at the first vertex and, for a disconnected graph, builds a tree for that part only.
- Bridges and cut vertices assume a simple graph (no repeated edges), which the input rules already enforce. The DFS edge types page needs a directed graph.
- Strongly connected components use Kosaraju's method only; Tarjan's single-pass method is not shown. Component numbers depend on the order of the vertices.
- None of the new listings have a Python view yet. Not built from the graph gap list: priority-queue Bellman-Ford variants, draggable vertices.

## Added in 0.37.0 (trees, part B)

- Red-black insert only (no delete). Up to 10 different numbers. The tree is drawn with red and black nodes; the C++ listing uses parent pointers, which are not drawn.
- B-tree insert only (no delete, no search page), minimum degree 2 or 3, up to 12 different keys. A B-tree is shown as a table of nodes, level by level, not as a drawing, because one node holds several keys.
- Trees for the question pages are typed level by level (place i has children at 2i+1 and 2i+2, "-" for an empty place), up to 15 places. A deep thin tree needs many "-" places and does not fit; that is a limit of this way of typing.
- "Is it a search tree?" treats repeated values as invalid. Lowest common ancestor needs different values; it works on any binary tree, and does not use the faster search-tree shortcut (it is only mentioned).
- Morris traversal shows the temporary links in a table, not as extra lines in the picture. Only the in-order version is built (not pre-order).
- None of the new listings have a Python view yet.

## Added in 0.36.0 (theory of automata)

- Machines are capped at 8 states and 40 moves; words at 12 symbols (14 for the stack page). The empty move in an NFA is written `e`, so `e` cannot be a real symbol there. State names are sorted naturally and shown by name.
- DFA minimisation needs a complete DFA (a move for every state and symbol) and drops unreachable states first. It uses table-filling by partition refinement, not Hopcroft's faster method.
- The subset construction shows the DFA as a table of sets, not as a drawn graph; machines are not drawn as state diagrams anywhere in this subject.
- Regular expressions support letters, digits, `( ) | * + ?` only (no classes, no escapes, no `.`); the pattern is capped at 20 characters. The whole word must match.
- Grammar parsing (CYK) needs Chomsky normal form typed by the user; the page does not convert a grammar to that form. Up to 8 symbols.
- The stack page has three fixed languages (aⁿbⁿ, equal a and b, w c wᴿ), not a general PDA editor.
- The Turing machine stops after 200 steps and says so; the tape is at most about 40 cells each side of the start, the start state is `q0` and the stopping state `halt`. Single tape, deterministic only.
- None of the new listings have a Python view yet.

## Added in 0.35.0 (digital logic)

- Limits: base conversion up to 12 digits and below 4,294,967,296 in bases 2, 8, 10 and 16; two's complement and addition with 3 to 8 bits; Gray code up to 4 bits; Hamming (7,4) only (one error); Boolean functions with 2 to 4 variables; flip-flop series up to 12 pulses; counters of 2 to 4 bits and up to 20 pulses; detector patterns of 2 to 4 bits and inputs up to 16 bits.
- Quine–McCluskey picks the cover greedily after the essential prime implicants, so the answer is always correct but not always the very shortest possible (Petrick's method is not built).
- The Karnaugh map is shown as rows of cells, not drawn as a bordered grid with outlines around groups; the groups are shown by colour and listed in the step text. Only the groups chosen by Quine–McCluskey are shown.
- Not built yet in this subject: logic gate and circuit drawings, multiplexers and decoders, adders drawn as gates, registers and shift registers, memory, floating point, BCD, 5-variable maps, state diagrams drawn with arrows.

## Added in 0.34.0 (discrete maths)

- Limits: sieve up to 60, factorisation up to 999, modular power base and modulus up to 9999 (exponent up to 100,000), CRT moduli 2 to 30 and exactly two congruences, extended Euclid inputs up to 9999, formulas up to 4 letters and 9 operators, sets of up to 8 numbers in a universe of 1 to 20, relations on 2 to 5 elements, permutations of up to 4 items, combinations from up to 6 items, up to 3 divisors for inclusion–exclusion, degree sequences of 2 to 8 vertices.
- The truth-table, formula-equality and set-operation listings are templates or small helpers (the formula is written in place of `f`), so they were not compiled against the page; they are covered by tests with independent models.
- Combination steps include dead-end branches (the listing has no early cut-off), so the trace is a little longer than needed.
- Not built yet in this subject: modular arithmetic tables, linear Diophantine equations, Euler's totient, recurrence relations, generating functions, graph theory beyond degrees (planar, colouring, Euler and Hamilton paths), proofs by induction.

## Added in 0.33.0 (more trees)

- Trees are capped at 12 nodes, arrays at 8 (segment tree) or 12 (Fenwick tree), commands at 20 and AVL deletes at 4. Values are whole numbers from -99 to 99.
- BST to AVL builds the tree from an insertion order (no drag-and-drop editing). It always rebuilds with the middle rule, so an already balanced tree may come out with a different (still balanced) shape.
- The segment tree answers sums only (not min or max) and uses 0-based positions; the Fenwick tree uses 1-based positions as is usual.
- Red-black trees, B-trees, BST validation, LCA, diameter and iterative or Morris traversals are still to come (Trees part B).

## Added in 0.32.0 (more linked lists)

- Lists are capped at 10 nodes alive at once, commands at 25, LRU capacity 1 to 5 and keys 0 to 99. Values are whole numbers from -99 to 99.
- The doubly linked list draws forward (next) arrows only; the prev pointers are shown in a table beside the picture, not as backward arrows.
- Palindrome check reverses the second half in place and does not put it back (the listing says so in the quick reference), so the final picture shows the changed list.
- The LRU cache is shown as a strip of key:value pairs, not as drawn nodes, and the key-to-node map is described in the steps, not drawn.
- A list that is both circular and doubly linked is not built.

## Added in 0.31.0 (more basics)

- Commands are capped at 40, monotonic stack lists at 30 items, the circular queue at 2 to 8 slots, fast Fibonacci at n = 90 (the largest exact in a 64-bit number).
- The heap is shown as its array only (with parent and child rules in the step text), not as a drawn tree.
- The priority queue is a min-heap on numbers; no custom priorities or max-heap switch.
- **Still open:** unary minus ("-3 + 4", "2 * -x") is not accepted by the infix to postfix page. It needs a separate negate token and a one-operand step in the postfix evaluator, so it was left for a later round instead of being half done.

## Added in 0.30.0 (more string tools)

- Text is capped at 40 characters, patterns at 10, trie and Aho-Corasick at 8 words of up to 10 lowercase letters (a to z). Z and Manacher cannot take "#" in the text.
- Boyer-Moore here is the Horspool version (bad-character shift only). The good-suffix rule of full Boyer-Moore, suffix automata and suffix arrays are not built.
- The trie and the Aho-Corasick automaton are shown as tables (node, path, parent or fail link), not as a drawn tree; a tree picture is a possible later upgrade.
- Aho-Corasick counts every word ending at every position (overlaps included) and the page lists words by start index.

## Added in 0.29.0 (more searching)

- Jump search uses the block size ⌊√n⌋ only. Interpolation search needs whole numbers within ±1,000,000 and all lists are capped at 60 items. Rotated search needs all-different values, and the list must be turned around once (no repeated values).
- Search on the answer covers one problem (ship capacity: weights 1 to 99, days from 1 to the number of packages). Other "search the answer" problems (square root, split array, koko bananas) are not built.
- The new methods have no Python view yet unless the translator accepts the listing; pseudocode works.

## Added in 0.28.0 (more sorts)

- Counting sort needs whole numbers and a spread (biggest minus smallest) under 200; radix sort needs whole numbers from 0 up to 999,999,999, base 10 only (no negatives, no other bases); bucket sort uses n buckets and works for any numbers.
- The four new sorts have no Python view yet (the translator marks them "not ready", pseudocode works) because their listings use library calls and `--count[...]` inside an expression.
- Bucket sort sorts each bucket in one step (the comparisons are counted, but each comparison is not shown). Shell sort uses only the halving gap sequence.
- The random pivot is a fixed formula seeded from the list, so "random" gives the same picks for the same list.
- The stability report reads one run. "Stable on this list" is not a proof that the method is stable; the quick reference states the general property.
- Merge sort still does not draw its temporary copies and heap sort is not drawn as a tree.
