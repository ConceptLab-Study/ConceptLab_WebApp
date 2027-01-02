# Changelog

## 0.48.0 (New brand, page flow, subject menu)

- **Brand:** the new ConceptLab logo, blue and navy colours and the Sora font (`@fontsource-variable/sora`, served with the site) replace the indigo and teal flask design. Icons are drawn from Boxicons path data in `components/ui/Icon.tsx`.
- **Solver pages:** one column, read top to bottom: set up, watch it run, code, method notes. The code no longer sits beside the picture. Bracket matching, binary search, sorting and searching now use the shared `AlgoLayout`.
- **Navigation:** the menu is now **Subjects** and opens in three steps (area, subject, page). Below 1024 px the header has a menu button that opens a drawer. The playback bar is two rows on a phone.
- **Registry:** `app/modules.ts` is the one list of areas, subjects and pages, including how each page is loaded. See `docs/ADDING_A_SUBJECT.md`.
- **Fixes:** dialogs keep focus inside and return it; a page that fails to load or crashes shows a message and a reload button; `+` and `-` change speed only while the playback controls have focus; arrow keys scroll a focused scrolling box; scrolling pictures can be reached by keyboard; the About page's privacy and planned-work text was corrected; all calculator tabs fit on a desktop screen.
- **Hosting and CI:** basic security headers in `vercel.json`; a GitHub Actions workflow runs unit tests, the build and browser tests.

## 0.47.0 (Lessons)

- New **Lessons** section (`/learn`, menu link "Lessons"): W3Schools-style pages, written in plain words, in the order that is easiest to learn from: the complete rules first, the example's unsolved picture, the solved example one step at a time, then a question with a hidden answer. Each lesson ends with a button that opens the matching visualizer, plus Previous and Next links and a lesson list beside the text (above it on a phone).
- First subject: **Searching and sorting**, eight lessons (linear search, binary search, bubble, selection, insertion, merge and quick sort, choosing a sorting method). Every picture and number in the worked examples is produced by running the method on the example, and tests check that each example ends sorted and each answer is right.
- Lessons are loaded one subject at a time, have their own page titles and link previews, and are part of the accessibility audit. More subjects will be added one at a time.

## 0.46.0 (More geometry, final feature round)

- New page `/algorithms/geometry-more` in the Geometry group, six topics: closest pair, farthest pair, circle through three points, how two circles meet (apart, touching, crossing, nested), centroid of a polygon, and a line sweep that counts crossings of horizontal and vertical segments.
- The drawing now also draws circles.
- Checks: tests against independent models; about 2,360 random cases give identical output from the C++ listings.
- This is the last planned feature round; after it the work is fixes only. `claude/ConceptLab_Backlog.md` was rewritten and a deferred-improvements document written from KNOWN_ISSUES.

## 0.45.0 (New subject: Geometry)

- New group **Geometry** with one page, `/algorithms/geometry`, and eight topics on whole-number points: do two segments cross, polygon area (shoelace), convex hull (Andrew's monotone chain), point in polygon (ray casting, with boundary detection), line through two points and distance, triangle kind and area, is a polygon convex, and Pick's theorem (counting whole-number points).
- The shared topic framework gained an optional **drawing**: points and shapes on a small grid, redrawn at every step (labelled points, polygons, segments, endless lines, highlighted parts). It has a text description for screen readers.
- All tests use whole-number cross products, so there is no rounding; only distances use a square root.
- Checks: results match independent models in tests, and about 3,000 random cases give identical output from the C++ listings.

## 0.44.0 (Neural network basics)

- New page `/algorithms/neural-networks` in the AI and machine learning group, six topics with real numbers at every step: one neuron (sigmoid, ReLU, tanh), activation functions compared, a 2-2-1 network forward pass, backpropagation (output error, blame passed back, all nine weights updated), softmax with cross-entropy, and gradient descent on a curve (shows what the learning rate does, including overshooting).
- Backpropagation slopes are checked against finite differences in tests; the XOR weights example really solves XOR; 1,800 random cases give identical output from the C++ listings.

## 0.43.0 (AI and machine learning basics)

- New group **AI and machine learning** with one page, `/algorithms/ml-basics`, and eight topics worked on tiny data with real numbers at every step: gradient descent for a line, k-means clustering, k-nearest neighbours, perceptron learning, decision tree best split (Gini), naive Bayes (with smoothing), accuracy, precision, recall and F1 from a confusion matrix, and logistic regression.
- Each topic shows a C++ function (lines fit a phone), a table that grows step by step, the rule, a shortcut and a common mistake, and can be saved as a text file.
- These are ordinary calculations; no AI service is used. Decimal inputs (learning rates, x values) are accepted on the topics that need them.
- Checks: results match independent models in tests, and 2,399 random cases give identical output from the C++ listings.

## 0.42.0 (Platform: accessibility audit, saving steps)

- **Automatic accessibility check** (axe-core, WCAG 2.0 and 2.1 levels A and AA) now runs on every page in both themes as a browser test (`tests/e2e/a11y.spec.ts`, new dev dependency `@axe-core/playwright`). Its first run found and this version fixes:
  - dark mode: white surfaces (code-language buttons, Copy button, text boxes, some tables) had light text on a white background; they now use a theme-aware `bg-card` surface (the paper-style worked solutions on the Mathematics pages stay white on purpose);
  - 56 buttons whose accessible name did not contain their visible text (Prev, Ans, ln, x², xʸ, n!, |x|, mod, ×10ⁿ, AC); the names now start with the visible text, for example "AC (all clear)";
  - scrolling areas that a keyboard could not reach (array strips, queues, bar charts, stacks, code lines, working tables, calculator history) are now focusable.
- **Save the steps as a text file**: every page built on the shared framework (all the newer topic pages) has a button that downloads the input, every step with its explanation, and the answer as plain text.
- Python view audit (no change in behaviour): of 244 listings, 130 translate to Python and 114 do not (see KNOWN_ISSUES).

## 0.41.0 (Calculator: complex numbers and equations)

- Two new calculator tabs (the calculator now has six): **Complex** and **Equations**.
- **Complex**: add, subtract, multiply, divide, conjugate, size and angle (polar form), 1/A, whole-number powers (exact for whole numbers), all n-th roots (n up to 12), e^A and the natural log. Numbers are typed like 3+4i; every answer also shows r and the angle in radians and degrees.
- **Equations**: polynomials of degree 1 to 3 with real or complex roots and the working steps (discriminant, Cardano or the trigonometric method); systems of 2 to 4 linear equations (unique, none or infinitely many solutions); any equation in x solved numerically for real solutions inside a range, in radians or degrees.
- The equation text is read by the same sandboxed math.js as the scientific tab (no eval); complex numbers are parsed by hand.
- Tests: complex field laws and roots on random numbers, polynomial roots substituted back on random polynomials, Vieta checks, random systems checked by A x = b, numerical roots checked against exact roots, input errors, screen tests for both tabs, 1 browser test at 320 px.

## 0.40.0 (Operating systems, more topics)

- New page **More operating systems** (`/algorithms/os-more`, group Operating systems) with eight topics, each with a C++ listing, step text with real numbers, strips and tables, examples and a quick reference.
- **Clock** (second chance), **LFU** and **NRU** (R and M bits, write-backs counted) page replacement; **Next Fit** memory allocation; **Buddy system** (splitting, merging by address XOR size, internal fragmentation); **Multilevel feedback queue** (three queues, demotion, preemption by arrivals); **Multilevel queue** (foreground round robin, background first come first served); **Round Robin with context-switch time** (switches, time lost, CPU utilisation).
- Home page and menu: 52 pages.
- The eight listings were compiled (g++ 17, -Wall -Wextra, no warnings) and run on about 3,100 random cases; answers matched the page's traces exactly.
- Tests: each topic checked against an independent model (second-chance FIFO queue, map-based LFU and NRU, rotated-list Next Fit, occupancy array for the buddy system, special cases equal to FCFS and plain Round Robin for the queues, switch counting), hand-checked answers, input errors, page tests, 1 browser test at 320 px.

## 0.39.0 (Dynamic programming, more problems)

- New page **More dynamic programming** (`/algorithms/dp-more`, group Dynamic programming) with eight topics, each with a C++ listing, step text with real numbers, a table or strips, examples and a quick reference.
- **Coin change: number of ways** (coins outer loop), **Knapsack with one row** (capacity downwards), **LCS with two rows**, **Longest palindromic subsequence** (table by substring, palindrome read back), **Equal-sum partition** (subset table and the two groups), **Increasing subsequence in O(n log n)**, **Word break**, **Maximum subarray (Kadane)**.
- Home page and menu: 51 pages.
- The eight listings were compiled (g++ 17, -Wall -Wextra, no warnings) and run on 3,200 random cases; answers matched the page's traces exactly.
- Tests: each topic checked against a direct definition on random inputs (counting multisets, every subset, full-table LCS, every subsequence for palindromes, quadratic LIS, plain recursion, every block), input errors, page tests, 1 browser test at 320 px.

## 0.38.0 (Graphs, more algorithms)

- New page **More graph algorithms** (`/algorithms/graph-methods`, group Graphs) with ten topics, each with a C++ listing, step text with real numbers, a drawn graph (where it makes sense), a table, examples and a quick reference.
- **Floyd-Warshall** (all-pairs distances, negative cycle report), **Union-find** (find with path compression, union by size, cycle-closing edges), **Bipartite check** (BFS two-colouring, shows the edge that breaks it), **Bridges and cut vertices** (discovery and low values), **Strongly connected components** (Kosaraju, two passes), **Maximum flow** (Edmonds-Karp, reverse edges, minimum cut explained), **A* on a grid** (open and closed cells, g+h), **Dijkstra with a priority queue** (stale pairs skipped), **Prim with a priority queue**, **DFS edge types** (tree, back, forward, cross, with discovery and finish times).
- Home page and menu: 50 pages.
- The C++ listings of all 10 topics were compiled (g++ 17, -Wall -Wextra, no warnings in the listings) and run on 3,000 random cases; answers matched the page's traces exactly.
- Tests: each topic checked against an independent model on random graphs (Bellman-Ford, brute-force colourings, removing each edge or vertex, mutual reachability, every cut for max flow, plain BFS for A*, Kruskal for Prim, topological order for cycles), input errors, page tests, 1 browser test at 320 px.

## 0.37.0 (Trees, part B)

- New page **Red-black trees, B-trees and tree problems** (`/algorithms/tree-problems`, group Data structures) with seven topics. Each has a C++ listing, step text with real numbers, examples and a quick reference.
- **Red-black tree insert**: red or black nodes drawn in the tree; recolouring and one or two rotations, with the uncle rule explained at each step; counters for rotations and recolourings.
- **B-tree insert** (minimum degree 2 or 3): full nodes are split on the way down, the middle key moves up; shown as a table of nodes by level.
- **Is it a search tree?** passes the allowed range down the tree and shows the first node that breaks it.
- **Lowest common ancestor**, **tree height and diameter** (one walk gives both), **traversals with a stack** (in-order, pre-order, post-order) and **Morris traversal** (in-order with no stack, temporary links listed in a table).
- Trees for the question pages are typed level by level ("8 4 12 - 6"), with plain messages for mistakes.
- The tree picture got two new node colours (red, black). The page code behind "More trees" is now shared with the new page.
- Home page and menu: 49 pages.
- The C++ listings of all 7 topics were compiled (g++ 17, -Wall -Wextra) and run on 3,340 random cases; answers matched exactly. The check found a real mistake in my red-black fix-up (the loop kept going after a rotation); fixed before delivery.
- Tests: red-black rules and depth bound on random inputs, B-tree size and level rules, validation, diameter, lowest common ancestor, traversals and Morris compared with plain recursion on random trees, input errors, page tests, 1 browser test at 320 px.

## 0.36.0 (new subject: Theory of Automata)

- **New subject "Theory of Automata"** with two pages and 8 topics, on the shared framework. Each topic has a C++ listing, step text with real numbers, tables or strips, examples and a quick reference.
- **Finite automata** (`/algorithms/finite-automata`): run a word through a DFA, run a word through an NFA (with empty moves, set of states after each symbol), convert an NFA to a DFA by subset construction (table of sets), and DFA minimisation (remove unreachable states, split classes round by round).
- **Regex, grammars, stacks and Turing machines** (`/algorithms/grammars-turing`): regular expression to NFA by Thompson's construction and matching, CYK parsing of a Chomsky-normal-form grammar (triangle table), pushdown automaton with a visible stack for aⁿbⁿ, equal a and b, and w c wᴿ, and a Turing machine you can program with rules (tape, head, state, step limit 200).
- Machines and rules are typed as plain text ("0 a 1; 1 b 0") and read by small safe parsers; nothing is evaluated as code.
- Home page and menu show the new subject (13 subjects, 48 pages).
- The C++ listings of all 8 topics were compiled (g++ 17, -Wall -Wextra) and run on 3,945 random cases; final answers matched the page's traces exactly.
- Tests: 11 solver tests against independent models (brute-force paths for NFAs, word-equivalence for minimisation, JavaScript RegExp for 10 patterns, direct definitions for CYK and the stack languages, Turing machine runs and errors), page tests for every method, 1 browser test including a 320 px phone.

## 0.35.0 (new subject: Digital logic)

- **New subject "Digital logic"** with three pages and 11 topics, built on the same shared framework as Discrete maths. Each topic has a C++ listing, step text with real numbers, tables or strips, examples and a quick reference.
- **Number systems and codes** (`/algorithms/number-systems`): base conversion between 2, 8, 10 and 16 (place values, then repeated division), two's complement (flip and add 1, read back with bit weights), binary addition with signed overflow (carry into the sign bit against carry out), Gray code, Hamming (7,4) code (encode, flip any one bit, syndrome, repair).
- **Boolean minimisation** (`/algorithms/boolean-minimisation`): minterms and maxterms (SOP and POS), Quine–McCluskey (pass-by-pass merging, prime implicants, cover chart, essential and greedy choices, don't cares) and a Karnaugh map drawn as a Gray-coded grid with each group highlighted.
- **Flip-flops, counters and state machines** (`/algorithms/sequential-logic`): D, T, JK and SR flip-flops over a series of clock pulses, binary up/down counters with any modulus (flipped bits shown), and a sequence detector (state table and run, overlapping matches).
- Home page and menu show the new subject (12 subjects, 46 pages).
- The C++ listings of the 10 topics with a fixed answer were compiled (g++ 17, -Wall -Wextra, no warnings in the listings) and run on 4,973 random cases; answers matched the page's traces exactly. The Karnaugh map listing is a small layout helper and is covered by tests instead (cells unique, neighbours differ in one bit including across the edges, same groups as Quine–McCluskey).
- Tests: 15 solver tests against independent models (toString for bases, bit patterns, arithmetic for overflow, every single-bit Hamming error, a brute-force check that Quine–McCluskey covers every 1, never a 0, and returns prime implicants, a naive substring search for the detector), page tests for every method, 1 browser test including a 320 px phone.

## 0.34.0 (new subject: Discrete maths)

- **New subject "Discrete maths"** with three pages, 17 topics in all. Each topic has a C++ listing, step text with real numbers, tables or strips, examples and a quick reference. All three pages share one small framework (`src/modules/algorithms/discrete/`).
- **Number theory** (`/algorithms/number-theory`): GCD and LCM by Euclid, extended Euclid (Bézout, modular inverse), sieve of Eratosthenes (up to 60), fast modular power (binary exponent table), prime factorisation with divisor count, Chinese remainder theorem for two coprime moduli.
- **Logic, sets and relations** (`/algorithms/logic-sets`): truth table with tautology/contradiction/contingency verdict, are two formulas equal (with the differing row), set operations (union, intersection, both differences, symmetric difference, complement, subset test, size rule), power set by bit masks, relation properties (reflexive, symmetric, antisymmetric, transitive, equivalence relation or partial order, with a counterexample) and transitive closure by Warshall. Formulas are read by a small safe parser (no `eval`): letters p to z, `! & | ^ -> <->` or ¬ ∧ ∨ ⊕ → ↔, brackets, 0 and 1.
- **Counting and graph degrees** (`/algorithms/counting`): Pascal's triangle and C(n, k), permutations in dictionary order (next-permutation rule), combinations listed by choose-and-step-back, inclusion–exclusion for up to three divisors (checked against a direct count), degree sequences by Havel–Hakimi with the handshake check.
- Home page and menu got the new subject (11 subjects, 43 pages).
- The C++ listings that have a fixed answer (14 of the 17 topics) were compiled (g++ 17, -Wall -Wextra, no warnings) and run on 6,000 random cases; final answers matched the page's traces exactly. The truth table, formula equality and set operations listings are templates or short helpers and were checked by tests against independent models instead.
- Tests: 23 solver tests (gcd, Bézout, sieve, power, factors, CRT against brute force or identities; parser precedence and error messages; sets against JS sets; relations and closure against a model; Pascal, permutations, combinations, inclusion–exclusion; Havel–Hakimi against a brute-force graph search), page tests for every method, 1 browser test including a 320 px phone.

## 0.33.0 (gap filling: Trees, part A)

- **New page "More trees"** (`/algorithms/tree-methods`, Data structures group) with four topics, each with a real C++ listing, drawn trees, step text with real numbers, examples and a quick reference: **BST to AVL** (turns a plain search tree built from an insertion order into a balanced AVL tree: walk it in order to get a sorted list, rebuild with the middle value as root, then show heights before and after, e.g. a stick of 7 becomes height 3), **AVL delete** (leaf, one child, two children with the in-order successor, then the rotations on the way back up: left-left, left-right, right-right, right-left, with balance factors drawn), a **segment tree** (build, range sum, point update; nodes show their range and sum, with colours for used, overlapping, skipped and updated) and a **Fenwick tree** (add and prefix sum with the lowest set bit, binary shown in the steps).
- `TreeView` gained an optional `labels` prop so unbuilt segment-tree nodes can show "?".
- Plain-word messages for repeated values, too many values, bad commands, positions out of range and wrong number counts.
- The C++ listings were compiled (g++ 17, -Wall -Wextra, no warnings) and run on 4,000 random cases; resulting tree shapes (pre-order), final arrays and query results matched the page's traces exactly.
- Tests: 12 solver tests (balanced and same values after BST to AVL, AVL property after every delete against a model, segment tree and Fenwick tree against plain arrays), 3 page tests, 1 browser test including a 320 px phone.

## 0.32.0 (gap filling: Linked lists)

- **New page "More linked lists"** (`/algorithms/list-methods`, Data structures group) with five topics, each with a real C++ listing, drawn nodes and arrows, a pointer table, step text with real numbers, examples and a quick reference: remove the n-th node from the end (two pointers, one pass, head case included), palindrome check (slow and fast pointers, reverse the second half, compare from both ends), a doubly linked list (insertFront, insertBack, removeFront, removeBack, remove x, with a prev and next table), a circular linked list (tail pointer only, addFront, addBack, removeFront, rotate, the last node's arrow runs back to the head) and an LRU cache (list of recent use plus a map, hits, misses and evictions; capacity 1 to 5).
- Plain-word messages for unknown commands, missing or extra values, n out of range, capacity out of range, keys below 0 and a picture that would hold more than 10 nodes.
- The C++ listings were compiled (g++ 17, -Wall -Wextra, no warnings) and run on 4,000 random cases; final lists and printed output matched the page's traces exactly.
- Tests: 11 solver tests (array and Map models, every n, every rotation of commands), 3 page tests, 1 browser test including a 320 px phone.

## 0.31.0 (gap filling: Stacks, queues and Fibonacci)

- **New page "More basics"** (`/algorithms/more-basics`, Basics group) with five tools, each with a real C++ listing, step text with real numbers, examples and a quick reference: a deque (both ends), a circular queue (fixed slots, wrap-around with mod, full and empty reported), a priority queue as a min-heap (insert sifts up, extractMin sinks the last item, peek), a monotonic stack (next greater item) and fast-doubling Fibonacci (reads the bits of n, shows the pair F(k), F(k+1), exact up to n = 90).
- Plain-word messages for unknown commands, missing or extra values, wrong slot counts and n out of range.
- The C++ listings were compiled (g++ 17, -Wall -Wextra, no warnings) and run on 4,000 random cases; output and final contents matched the page's traces exactly.
- Tests: 11 solver and 3 page tests (models for each structure, brute force for next greater, the plain recurrence for every n up to 90), 1 browser test including a 320 px phone.
- Not done in this round (logged in KNOWN_ISSUES): unary minus in the infix converter.

## 0.30.0 (gap filling: String matching)

- **New page "More string tools"** (`/algorithms/string-methods`) with six tools, each with a real C++ listing, step text with real letters and indexes, examples and a quick reference: the naive scan, the Z algorithm (z values shown under the joined string), Boyer-Moore-Horspool (shift table), Manacher (longest palindrome, padded text and radius row), a trie (node table, whole word versus prefix) and Aho-Corasick (automaton table with fail links, all words found in one pass).
- Plain-word messages for empty, too long, "#" in Z or Manacher text, capitals or digits in trie and Aho-Corasick words, repeated words, too many words.
- Listings compiled with g++ 17 (-Wall -Wextra, no warnings) and checked against brute force on 30,000 random cases each (180,000 checks, 0 wrong).
- Tests: 14 solver and 3 page tests, 1 browser test including a 320 px phone.

## 0.29.0 (gap filling: Searching)

- **New page "More ways to search"** (`/algorithms/search-methods`) with seven methods, each with a real C++ function, step text with the real numbers, five examples and a quick reference: jump search (blocks of √n), interpolation search (guess by value; whole numbers), exponential search (double, then binary search), first occurrence and last occurrence (lower and upper bound, the answer also says where a missing value would be inserted and how many copies there are), search in a rotated sorted list, and binary search on the answer (smallest ship capacity for the packages in order and a number of days; the cells show which day each package goes on).
- Plain-word messages for unsorted lists, lists that are not rotated, repeated values in a rotated list, non-whole numbers for interpolation, bad weights and too many days.
- The C++ listings were compiled (g++ 17, -Wall -Wextra) and checked against `std::` lower/upper bound and brute force on 30,000 random cases each (about 208,000 checks, 0 wrong).
- Tests: 14 solver and 3 page tests (random lists against brute force, every rotation, every capacity), 1 browser test including a 320 px phone.

## 0.28.0 (gap filling: Sorting)

- **Four more sorts** on the Sorting page (ten in all): Shell sort (gap halving), counting sort (counts, running totals, stable placement from the right), radix sort (least significant digit first, one counting pass per digit) and bucket sort (spread, sort each bucket, join). Counting and radix show their helper storage (counts, the output list, the buckets) in a row under the bars.
- **Quick sort pivot rule**: last item (as before), first, middle, median of three, or random (seeded from the list so a replay is identical). The "Move the pivot to the end" step is its own highlighted line of the listing. On an already sorted list, the middle and median-of-three rules avoid the lopsided worst case.
- **Stability check**: the answer box says whether equal values kept their original order on this list, and names the pair when they did not.
- Counting needs whole numbers within 200 of each other; radix needs whole numbers that are 0 or more; the page explains this in plain words instead of failing. Compare mode also offers the new sorts.
- The C++ listings of the four new sorts and the quick sort were compiled (g++ 17, no warnings) and checked against `std::sort` on 20,000 random lists each (100,000 checks, 0 wrong).
- Tests: 600 new sort checks, 3 browser tests.

## 0.27.0

- **Function graphs** (Mathematics): up to four formulas in x drawn together, a trace slider with exact values, zoom, pan and typed limits, an optional dashed slope curve (derivative), and a table of roots, y-intercepts, peaks, valleys and meeting points.
- **Put the algorithm in order** (new Practice group): ten short programs with shuffled lines. Three levels: plain-English sentences, real C++ lines, and real lines with decoys to leave out. Check says which lines are right and, for the others, where they belong and why; a hint shows the first wrong line; when solved the program runs step by step.
- **Practice: be the computer**: "which line runs next?" and "what value will it have?", eight questions at a time, built from real interpreter runs, with a score and a review of mistakes.
- Keyboard: Home and End jump to the first and last step, plus and minus change the speed, arrow keys move around the Algorithms menu.
- Out-of-date entries removed from `docs/KNOWN_ISSUES.md`.
- Code: `src/modules/math/graphing/`, `src/modules/practice/`. New tests: 8 graphing, 31 practice and 5 page tests, 6 browser tests.

## 0.26.0

- **Code in three languages.** The code box has a C++ / Python / Pseudocode switch. Python and pseudocode are translated from the C++ listing line by line, so the highlighted line still follows the step. The choice is remembered in the browser. Where a listing uses something the translator cannot turn into Python safely (structs with methods, lambdas, brace initialisers, iterators, sets and maps), the box says so and shows the C++; the pseudocode view works for those. "Your own algorithm" shows your code as typed, with no switch.
- **Share a link with your input.** The header has a Share button: a link that carries what was typed in the boxes and the playback step, a Copy link button, a Send option on phones, and "Print or save as PDF" (toolbars are hidden when printing).
- **Save pages.** A Save button in the header keeps pages in this browser; the home page lists them under "Your saved pages".
- **Page titles and link previews.** Each page sets its own tab title and description. The build also writes one small HTML file per page with its own title and preview tags (`scripts/meta-pages.mjs`, uses `SITE_URL`, default `https://getconceptlab.app`), and a 1200x630 `public/og.png`.
- **Friendlier "page not found"** with the missing address, a search button and popular pages.
- Code: `src/components/code-viewer/translate.ts`, `src/app/{pageMeta,bookmarks,shareState}.ts`, `src/app/components/PageTools.tsx`, `src/app/routes/NotFoundPage.tsx`. 24 new unit tests and 6 new browser tests (`tests/e2e/share-code.spec.ts`).

## 0.25.0

- **Compare is always this versus that.** A and B can no longer be the same algorithm: picking the one already chosen on the other side moves the other side to a different algorithm. The old "same algorithm" note is gone.
- **Six more Compare problems (14 in all):** graph search (BFS vs DFS, vertices held at once), shortest paths (Dijkstra vs Bellman-Ford, edges looked at; Dijkstra says plainly it cannot run on a negative edge), spanning trees (Prim vs Kruskal), hash tables (chaining, linear, quadratic probing; probes), trees (plain BST vs AVL; height) and knapsack (0/1 vs unbounded; best value, higher is better).
- Linked lists are not offered: their operations are different problems, not two ways to do one.

## 0.24.0

- **More Compare problems.** Compare now has eight: sorting, searching a sorted list, **page replacement** (FIFO, LRU, Optimal; page faults), **disk scheduling** (six policies; head movement), **CPU scheduling** (five policies; average waiting time), **memory allocation** (first, best, worst fit; processes left without a block), **string matching** (KMP against Rabin-Karp; checks) and **Fibonacci** (plain recursion, memoization, table; calls plus additions). Each family has its own inputs and examples, shows a picture suited to it (bars, cells, a frames table or a short list of facts), live counters, and a verdict that names what is being compared. A running-cost chart appears where cost builds up step by step (not for CPU scheduling or memory allocation).
- Code: families live in `src/modules/compare/families.ts`; `lanes.ts` holds the shared types and the verdict. The verdict wording changed to "X came out ahead".
- Checked against known textbook answers: page faults 15 / 12 / 9 (FIFO, LRU, Optimal) and Belady's anomaly 9 to 10; disk movement 640 (FCFS) and 236 (SSTF).
- Tests: 12 compare unit tests, 6 compare page tests, 3 compare browser tests.

## 0.23.1

- **Limits at infinity:** the Limits page now accepts `inf`, `infinity` or `∞` (with `+` or `-`) as the point. It evaluates f at 10, 100, ... 10^6 (or -10, -100, ...), then says whether f settles on a value, grows towards +∞ or -∞, or has no limit, and the answer is typeset with the infinity sign. New example "Limit at ∞". The Derivative still needs a number.
- Tests: 3 new unit tests, 1 new browser test.

## 0.23.0

- **Compare mode** (new page `/compare`, "Compare" in the header). Pick two algorithms that solve the same problem, give one input, and both run side by side from a single playback bar. Sorting: any two of bubble, selection, insertion, merge, quick, heap. Searching a sorted list: linear against binary search (the list is put in order first for both). Each side shows its own picture, step text and live counters; a "Work so far" chart plots comparisons plus swaps/writes at every step, and a verdict line says which did less work. Side by side on tablets and computers, stacked (up and down) on phones.
- **Report form:** the button now always says "Send report". When sending is not switched on it opens a ready-written Gmail message to the owner in a new tab (and copies the text); the old "Copy report" wording is gone.
- Tests: 5 compare unit tests, 4 compare page tests, 1 rewritten report test, 2 new browser tests.

## 0.22.1

- **About page Email link** now opens a Gmail message to the creator in a new tab (it was a plain `mailto:` link, which shows an invalid page when the computer has no mail app set up). The address is also shown as text so it can be copied.
- **Calculator:** the tab bar no longer shows a small up/down scrollbar (a 1 pixel overflow from the tab underline); it scrolls sideways only.
- **Calculator:** the "EE" key is now labelled ×10ⁿ and explained under the keypad (2, ×10ⁿ, 3 means 2 × 10³ = 2000). With no number before it, it types 1E so the E is not read as the constant e.
- Tests: 4 new unit tests and 3 new browser tests; the tab-bar test was checked to fail without the fix.

## 0.22.0

- **Divide and conquer gains Closest pair of points and Karatsuba multiplication**, modelled on the owner's Python visualiser. Closest pair: scatter plot with the current part, dividing line, strip and best pair; "zoom to the current part"; a circular **magnifier** (mouse, touch, wheel and +/- buttons); a close-up of the answer; typed or random points (spread out, clustered, nearly a line). Karatsuba: the split into a, b, c, d, the three products, the cross term and the combine written out step by step, a call tree, base-case size and levels-shown settings.
- **Every Divide and conquer algorithm** now has a per-level table (calls, base cases) and a "check against a simple method" that shows PASS.
- Tests: 36 new unit tests, 2 browser tests. C++ listings compiled and compared with the page on 3,000 + 3,000 random cases, 0 mismatches. See `docs/DIVIDE_CONQUER.md`.

## 0.21.0

- **Report a problem on every page** (💬 header button and footer link). A guided form asks for the kind of problem, the step (filled in automatically from the playback bar), what the reader was doing and which numbers they used, what confused them, what they expected, their level, and an optional email. Reports are checked in the browser (required boxes, minimum detail, gibberish and repeated-word detection, link limit, hidden spam field, one a minute and five a day) and then emailed to the site owner through Web3Forms with the subject `[ConceptLab] [type] Page - Step n of m`, so a mail filter can label them. Needs `VITE_FEEDBACK_KEY` (see `docs/FEEDBACK.md`); without it the form copies the report instead.
- **Install as an app** (📲 header button next to Search): real install prompt on Chrome/Edge, device-specific instructions for iPhone Safari and Android. New web app manifest, icons (192, 512, maskable, Apple touch icon) and tags. The footer now says "Nothing is sent unless you send a report."
- Fixed: the Install box opened behind the sticky header (the header's blur made it the container for fixed boxes); it is now drawn on the page body. Form and About wording made plainer, and the line about AI on the About page was removed.
- Tests: 24 new unit tests (checks, subject and message, limits, sending with a pretend network, dialog, install) and 2 browser tests.

## 0.20.0

- **The optional AI box is hidden for now.** The code, tests and docs stay; one switch, `AI_ENABLED` in `src/modules/algorithms/custom/ai.ts`, turns it back on. While off, the page shows no AI box, no AI key field, no "needs AI" example and no AI wording, and never reads or writes a saved key.

- **Plain-English guide on every solver page** (`src/app/beginnerGuides.ts`, shown by `BeginnerGuide` in the layout): a slim bar "New to this? Read the plain-English guide" that opens to the goal in one sentence, a real-life picture, the new words explained, what to watch while the steps play, and one experiment to try. A unit test fails if any page lacks a guide. Two opening steps were also made clearer: KMP now says it first builds a helper table and why, and the knapsack table says how to read rows and columns.

- **Beginner-friendly step text** on the Your own algorithm page: every step now shows the real numbers, for example `mid is set to (0 + 7) / 2 = 3 (whole-number division drops the fractional part)`, `Is a[mid] == target? With the numbers filled in: 12 == 23. This is false.`, `The result is 2 * 1 = 2`, and in recursion "the earlier call fact(3) pauses here and waits for this one to finish". Assignments show the old value, and loop counters show `j: 0 → 1`.

Your own algorithm: paste code and step through it.
- New page **Your own algorithm** (`/algorithms/custom`, group "Your own code"). It reads a C++ and JavaScript style subset and runs it with a small **built-in interpreter** (no `eval`, no `new Function`). Every statement records a step: the line is highlighted, variables and arrays are drawn (changed cells and index variables such as i, low, mid are marked), there is a call stack for recursion, printed output so far, and a plain explanation with the current values. The usual playback controls work.
- Safety limits: 2,000 steps, 400,000 operations, 200 nested calls, 500 items per array. An endless loop is stopped and the steps so far stay usable. Errors show the line (index outside an array, division by zero, unknown variable or function, syntax errors).
- **Optional AI button** (inside a closed box): the reader types their own key, and the browser sends the code straight to the AI service. The AI only rewrites pseudocode or other languages into the runnable subset. It never runs the algorithm; the interpreter does, so the steps stay correct. The key is kept for the tab only, or on the device if the box is ticked. Nothing is sent until the button is pressed.
- Six examples (binary search, bubble sort, factorial, GCD, prefix sums, and a pseudocode sample for the AI).
- Tests: 17 interpreter and AI unit tests, 5 page tests, 4 browser tests. The AI call is tested with a pretend network only. It has **not** been tried against the live service.

## 0.19.0

- **Search** (🔍 button beside the theme switch, or Ctrl/Cmd+K): finds any solver, the calculator or About by words in its title, subject or description; Enter opens the first match. "Browse the solvers" on the home page now opens it (the old `#subjects` link showed "page not found" in the hash-routed preview).

Textbook solutions for Mathematics, and a probability tree.
- **Calculus, Multivariable calculus and Linear algebra** now show a worked solution instead of a step-through animation: **Given**, **Required**, numbered **Solution** steps, a boxed **Answer**, and a figure only where it helps. No code panel and no playback bar on these three pages.
- Notation follows IEEE style: serif type, italic variables, bold vectors and matrices, equation numbers at the right margin as (1), (2), figure captions "Fig. 1." Typeset with KaTeX (new dependency `katex`, formulas come from the parsed expression tree, never from raw user text).
- **Probability: new "Frequency tree (100,000 people)" view.** Write branches as indented lines (`label probability`; 0.25, 25% or 1/4), choose Find and Given labels, and the tree splits 100,000 people along the branches. Conditional, joint and Bayes problems become counting: P = people with Find and Given ÷ people with Given.
- Mathematics solutions have more steps: every solution now starts from the definition or principle, shows substitution at each stage, and ends with a check (for example derivative: definition, slope, tangent and normal lines, concavity, numeric check; integral: node table and the sums behind each rule; matrix inverse: determinant test, 2 × 2 formula check, A·A⁻¹ = I; eigenvalues: the matrix A − λI, and A·v = λ·v for each eigenvector). A new test renders every algorithm and example on the three pages and fails on any typesetting error.
- Phone fix: the Algorithms menu was a fixed-width panel that ran off the right edge; on phones it now spans the screen width and scrolls inside itself. The home title also no longer overflows on 320 px screens. New browser test for both widths.
- Phone fix 2: wide equations on the Mathematics pages (for example a 3 × 6 augmented matrix with its row operation) are shrunk to fit the screen width instead of scrolling sideways. New browser test at 360 px.
- Phone fix 3 (found from your screenshots, on a wide folding-phone screen): the Algorithms menu was anchored to its button and ran off the right edge at tablet widths (640-900 px), which made the whole page scroll sideways. It is now anchored to the header and always stays inside the screen. The browser test now covers 320, 375, 700, 800 and 900 px.
- Launch checks: no `eval` or `new Function` in the app code, no secrets, `npm audit` reports 0 vulnerabilities (production dependencies), README updated, `.vitest` cache ignored.
- The frequency tree is also the last step of the Bayes, Joint table and Expected value views (same 100,000 base).
- The old step traces and C++ listings for the maths pages stay in the repository and are still unit tested; they are just not shown.
- Tests: 1,181 unit tests in 81 files, 140 browser tests. The new tree has a C++ listing but it was **not** cross-checked against compiled C++ (it is checked by unit tests, including agreement with the Bayes page on random inputs).

## 0.18.0

Calculus round: **three new pages** (31 pages, a new **Mathematics** group).
- **Calculus**: limits, derivative, maxima and minima, five integration rules, Newton, bisection, Taylor series, for any formula you type.
- **Multivariable calculus**: gradient and tangent plane, critical points, gradient descent, double integrals (variable inner limits), Lagrange multipliers; surfaces drawn as heat maps.
- **Linear algebra**: Gaussian elimination, determinant, inverse, LU, matrix product (all exact fractions), eigenvalues and eigenvectors (2 × 2 and 3 × 3), vectors, Gram-Schmidt.
- New safe formula parser (`modules/math/shared/expr.ts`: mathjs plus a whitelist, no `eval`), three new plot types (function graph, heat map with arrows and paths, vector plot) and docs `CALCULUS.md`, `MULTIVARIABLE_CALCULUS.md`, `LINEAR_ALGEBRA.md`.
- Tests: 1,171 unit tests in 79 files, 136 browser tests. C++ listings cross-checked on 4,835 random cases with 0 mismatches.

## 0.17.0

Refinement round: the site now looks and works like a real website.
- **Playback bar fixed**: the Prev, Play and Next buttons no longer jump up and down; the bar is docked to the bottom of the window on every algorithm page, and the explanation box keeps a minimum height.
- **Keyboard**: left and right arrows step, Space plays and pauses (not while typing, on the slider, in the calculator or with Ctrl/Cmd/Alt).
- **New home page**: hero, counts, how it works, solvers by subject with a colour per subject, calculator note.
- **New About page** (`/about`) with usage, keys, how answers are kept correct, privacy, plan and creator (editable in `app/siteInfo.ts`).
- **Sticky header with the current page marked, a footer on every page, a new logo and favicon, a refined indigo and teal palette** with a soft background glow, card styles and a page title and description.
- Tests: 1,077 unit tests in 72 files and 129 browser tests (new: buttons stay in place on four pages at two screen sizes, keyboard keys, home and About navigation, phone fit, text contrast on the new pages in both themes). See `docs/SITE.md`.

## 0.16.0

The rest of statistics in one round: **seven new pages** (28 pages in total), all in the Statistics group.
- **Probability**: counting, Bayes' rule, joint tables, expected value.
- **Distributions**: binomial, Poisson, geometric, normal, uniform, exponential, t, chi-square, F, and a central limit theorem simulation.
- **Estimation**: confidence intervals (z, t, proportion Wald and Wilson, variance) and sample size.
- **Hypothesis testing**: z, t (one sample, two sample Welch or pooled, paired), proportion, chi-square (fit and independence), power.
- **Regression and ANOVA**: simple regression, two predictors, one-way ANOVA.
- **Advanced statistics**: Mann-Whitney, Wilcoxon, maximum likelihood (four families), Bayesian updating, Markov chains.
- **Bayesian network**: query by enumeration and d-separation, with the graph drawn at each stage.
- New shared code: `modules/statistics/shared` (special functions, trace builder, config-driven page, test kit) and `visualizers/charts/VizPlot`. Graph edges can now be undirected or dashed.
- Tests: 1,068 unit tests in 70 files and 123 browser tests. The C++ listings of the new pages (except Distributions' CLT simulation, which has its own check) were compiled and compared with the solver on 8,025 random cases (0 mismatches) plus 3,000 for Distributions; 10 deliberately broken listings were all caught.
- Rank tests, MLE, Markov and the Bayesian network were checked against independent definitions (brute-force pair counts, residual orthogonality, Bayes' rule from scratch, numeric independence of d-separated variables).

## 0.15.0

Statistics round 1: **Descriptive statistics** (new menu group **Statistics**; 21 pages, seven groups).
- Mean, median and mode; variance and standard deviation (sample and population) with a working table; quartiles, IQR, fences, outliers and a box plot; z-scores, skewness and kurtosis; covariance and Pearson correlation with a scatter plot.
- New visualizer: `visualizers/charts/StatPlot` (dot plot, box plot, scatter plot, results and working tables). Real C++ functions in the code panel.
- Tests: 918 unit tests in 55 files (29 new) and the browser suite. Every statistic is compared with an independent formula on random data. The C++ listings were compiled and compared with the solver on 4,000 random cases (0 mismatches); five deliberate mistakes (wrong divisor, wrong median index, wrong skewness power, wrong mode rule, wrong fence multiplier) were all caught.
- Quartiles use the median-of-halves rule; other tools differ slightly (see `docs/DESCRIPTIVE_STATISTICS.md`).

## 0.14.0

Two new pages in Operating systems (20 pages in total).
- **Paging and segmentation**: paging with a page table, paging with a FIFO TLB (hits, misses, contents), and segmentation with base and limit. Page faults and segmentation faults are shown as such.
- **Synchronization**: producer and consumer with a bounded buffer, and the dining philosophers (one version that can deadlock, one with ordered forks). You choose the schedule; blocked threads, semaphore values and queues are shown, and a deadlock stops the run.
- New visualizers: `visualizers/tables/TranslationTable`, `visualizers/tables/SyncBoard`.
- Tests: 889 unit tests in 53 files (38 new) and the browser suite. Paging, TLB and segmentation are compared with independent versions on random cases, and the C++ listings were compiled and checked on 3,000 random cases with 0 mismatches (deliberate mistakes were caught). The synchronization solver is checked by invariants on random schedules (buffer never over or under, semaphores never negative, mutex held by one, no fork held twice, ordered forks never deadlock, a deadlock always means every philosopher holds exactly one fork). The synchronization C++ listings are NOT compiled and compared, because threaded code has no single fixed result.

## 0.13.0

Three new pages (18 in total; the menu keeps its six groups).
- **Hashing** (Data structures): chaining, linear probing, quadratic probing. A list of operations (insert, find, delete) runs on one table, step by step, with collisions, the probe path, deleted markers and a result list.
- **Divide and conquer** (Basics): fast power, maximum subarray, counting inversions, each drawn with the shared recursion tree, plus the list with the current range, `lo`, `mid` and `hi`.
- **Banker's algorithm** (Operating systems): the safety check (finds a safe sequence or says unsafe) and the resource-request algorithm (checks, pretends, tests safety, grants or rolls back), with an Allocation / Max / Need table.
- New visualizers: `visualizers/tables/HashTable`, `visualizers/tables/BankersTable`. `RecursionTree` is now used by two pages.
- Tests: 851 unit tests in 49 files (61 new) and the browser suite. Every solver is compared with an independent version (plain arrays for hashing; Kadane, brute force and pair counting for divide and conquer; trying every order of processes for Banker's). C++ cross-checks: hashing 4,500 cases, divide and conquer 6,000, Banker's 6,000, all with 0 failures, and deliberate mistakes in the listings were caught.
- **Test quality fix.** The random-number helper used in the earlier tests and cross-checks had weak low bits (for example `rnd(4)` repeated a pattern), so some random cases were less varied than intended. It is replaced by a better generator, and the earlier dynamic-programming cross-checks were re-run with it: 15,000 cases, 0 failures, and every deliberate mistake is now caught (one that slipped through before was in hashing's first draft).
- The contrast test now also covers the hashing slots and the Banker's table in both themes.

## 0.12.0

- **Dynamic programming: six more algorithms** (ten in total): unbounded knapsack, subset sum, rod cutting, longest increasing subsequence, matrix chain multiplication and minimum-sum grid path (with the cost grid shown above the table). Each has a real C++ function, a traceback and its own examples.
- **Dark and light mode.** A button in the header cycles Auto (follow the device), Light and Dark and remembers the choice in this browser. The theme lives in `modules/calculator/theme.css` and `app/theme.ts`; a tiny script in `index.html` applies the saved choice before the page paints, so there is no flash.
- **Colour fixes.** In dark mode the text on several coloured cells turned light while the cell stayed light, so numbers could not be read (the Dijkstra table and the DP grid). Every tint used behind text is now defined for dark mode, the DP grid uses a fixed dark text colour on its fixed fills, and the "finished" values in the Dijkstra table are no longer pale grey (they were only 2.5:1 against the background).
- Tests: a browser test now measures the real text/background contrast (WCAG ratio, at least 4.5) of the Dijkstra table and the DP cells in both themes, so this cannot quietly come back. A wider audit of all 15 pages in both themes found nothing below 3.2:1.
- C++ cross-check of the six new listings: 10,500 random cases, 0 failures; three deliberate mistakes were caught (an LIS that allows equal numbers needed small-range inputs with repeats to be caught, which are now included).

## 0.11.0

- **New page: Dynamic programming** (`/algorithms/dp`, new menu group). Four algorithms, each filling its table one cell per step: 0/1 knapsack, longest common subsequence, edit distance, coin change. Every step shows the cell being filled, the earlier cells it is built from and the rule in words; at the end a traceback path is drawn and the real choices are listed (items taken, the common letters, the edit operations, the coins used). Real C++ functions in the code panel.
- New shared visualizer `visualizers/tables/DpGrid`.
- Tests: 760 unit tests in 42 files (29 new) and 94 browser tests (2 new). The solvers are compared with independent references on random inputs (brute force for knapsack, plain recursion for LCS and edit distance, breadth-first search for coin change). The C++ listings were compiled and compared with the solvers on 6,000 random cases with 0 failures; two deliberate mistakes in the listings were caught.

## 0.10.0

- **Graphs: textbook iteration table.** Dijkstra, Bellman-Ford and Prim now show the table taught in class: vertices as column headings, ∞ everywhere except the start (0), one row per vertex picked (Dijkstra, Prim) or per round (Bellman-Ford). Rows appear as playback reaches them, the picked vertex is highlighted, changed values are amber and finished values fade. Built by `distanceRows` in `graphs/distanceTable.ts`, a pure function over the recorded trace, so it stays in step with playback and the C++ highlight.
- **Fibonacci: call tree view.** A "Stack and cells / Call tree" switch for plain recursion and memoization. Every call is a box that shows its answer when it returns (running, waiting and finished have different colours); memoized calls are green "memo" boxes that are not expanded. The solver now records `nodes` in each step. The drawing is a shared component, `visualizers/recursion/RecursionTree`, ready for merge sort, quicksort and DP.
- Tests: 731 unit tests in 39 files (20 new) and 92 browser tests (2 new).

## 0.9.0
- Two data-structure pages built in one round: **Linked lists** (insert, delete, reverse, middle, cycle detection, merge of two sorted lists) and **Trees** (in-order, pre-order, post-order, level order, BST search, BST insert, BST delete, AVL insert with rotations). 14 algorithms, each with a recorded trace, a real C++ function and a synchronized highlight. Details in `docs/LINKED_LISTS.md` and `docs/TREES.md`.
- New visualizers `ListView` (nodes with a pointer cell, arrows rewired step by step, named pointers above nodes, faded removed nodes, loop-back arrows, two rows for merge) and `TreeView` (in-order layout, height and balance labels for AVL, a ring on the current node).
- Navigation: new **Data structures** group in the Algorithms menu (five groups now).
- The C++ listings were compiled with g++ 13 (`-std=c++17 -Wall -Wextra`, no warnings) and run against the TypeScript answers on random inputs: 10,600 checks, no failures (including whole AVL trees with their stored heights). Deliberately broken listings were caught. The check program is not in the repository.
- Tests: 711 unit tests in 36 files (102 new) and 90 browser tests (17 new). The solver tests compare each algorithm with an independent version written differently: array operations and a visited-set walk for lists, iterative traversals, a parent-pointer delete and a parent-pointer AVL (a different route to the same tree) for trees.
- Bugs found while checking, all fixed: `TreeView` recursed forever on a tree whose child links form a loop (guard added); the merge page showed an error as soon as you switched to it from a list that was not sorted (it now swaps in a sorted list); a merge arrow ran through the pointer label above its target node; two buttons had the same name (an example called "Reverse" and the algorithm "Reverse").
- Mistakes in the tests themselves (the solver was right): the rotation count for 10 20 30 40 50 25 is 4, not 3 (1 + 1 + 2); the order of nodes in the DOM follows the layout, not the node ids.
- New docs: LINKED_LISTS, TREES. Updated: module registry, visualization system, architecture, known issues, getting started, README.

## 0.8.0
- Graphs section built in one round, one page with seven algorithms: BFS, DFS, Dijkstra, Bellman-Ford, Prim, Kruskal and topological sort. Each has a recorded trace, a real C++ function and a synchronized highlight. Details in `docs/GRAPHS.md`.
- New visualizer `GraphView` (SVG, vertices on a circle, weight labels, arrowheads for directed graphs, edge and vertex colours chosen by the algorithm). The page adds a side panel with the queue, stack, edge list or in-degrees and a per-vertex table.
- Navigation: new **Graphs** group in the Algorithms menu (now four groups, a 2-column grid).
- The C++ listings were compiled with g++ 13 (`-std=c++17 -Wall -Wextra`, no warnings) and run against the TypeScript answers on random graphs: 5,100 checks, no failures. Deliberately broken listings gave 580 failures. The check program is not in the repository.
- Tests: 609 unit tests in 30 files (58 new) and 73 browser tests (9 new).
- Bugs found while checking, all fixed: two opposite directed edges were drawn on top of each other; a graph with exactly two vertices drew both at the same point; on a phone the drawing was cut off at the right edge (it had a minimum width); in dark mode vertex letters were light on a light fill.
- Mistakes in the tests themselves (the solver was right): vertices are numbered by first appearance, not alphabetically; the topological order of the textbook graph; a start vertex that was the wrong one in the Bellman-Ford worst-order test.
- New doc: GRAPHS. Updated: module registry, visualization system, architecture, known issues, getting started, README.

## 0.7.0
- Seven sections built in one round: stacks and queues, Fibonacci, string matching (KMP, Rabin-Karp), CPU scheduling (FCFS, SJF, SRTF, Priority, Round Robin), page replacement (FIFO, LRU, Optimal), disk scheduling (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK) and memory allocation (First, Best, Worst Fit). 23 new algorithms, each with a recorded trace, a real C++ function and a synchronized highlight.
- New shared page layout `src/components/algo-ui/AlgoLayout.tsx` (header, algorithm picker, quick reference, input, answer, visual, counters, code, explanation, playback, complexity). All seven new pages use it. The older four pages still have their own copies of this layout.
- New visualizers: `QueueVisualizer`, `GanttChart`, `FrameTable`, `HeadPath`, `MemoryBlocks`, `AlignedRows`. `ArrayStrip` cells now grow for long labels, and `StackVisualizer`'s label column is wider.
- Navigation: the top bar now has an **Algorithms** menu grouped into Basics, Searching and sorting, and Operating systems (`src/app/modules.ts` is the one list that the menu and the home page both read). It closes when a page is chosen and when Escape is pressed. This also fixes the phone navigation wrapping problem from earlier versions.
- The C++ listings were compiled with g++ 13 (`-std=c++17 -Wall -Wextra`, no warnings) and run against the TypeScript answers on random inputs: 13,392 checks, no failures. Five deliberately wrong listings were all caught. The check program is not in the repository.
- Tests: 551 unit tests in 27 files (234 new) and 64 browser tests (32 new). The solver tests compare every algorithm with an independent version written differently (a unit-by-unit CPU simulator, a recency list for LRU, a look-ahead for Optimal, a distance calculation for disk, a plain loop for memory), plus textbook values.
- Bugs found while checking, all fixed:
  - Several highlighted C++ lines were off by one or two after the listings were finalised (Rabin-Karp's last line, Round Robin, memoization setup, table fill, First Fit). Found by counting listing lines by hand, then protected by tests that every named line is used and not blank.
  - Pressing Escape right after opening the menu did nothing in a real browser (the open state updates a moment later). Escape now closes the menu element directly.
  - Menu links were 32 px tall on a phone. They are now 40 px or more.
  - The first tick (0) of the Gantt chart was cut off at the left edge.
- Mistakes in the tests themselves (the solver was right each time): an off-by-one step index for `^`, a queue `front` value, the largest hole in the memory example (300, not 388), and the disk test's independent calculation, which skipped the trip to the disk end and sent C-LOOK's jump to the disk end instead of the farthest request.
- Found while writing the browser tests, not fixed (logged in KNOWN_ISSUES): the playback position is kept when you switch algorithm and the new trace has exactly the same number of steps.
- New docs: STACKS_QUEUES, FIBONACCI, STRING_MATCHING, CPU_SCHEDULING, PAGE_REPLACEMENT, DISK_SCHEDULING, MEMORY_ALLOCATION. Updated: module registry, visualization system, architecture, known issues, getting started, README.

## 0.6.0
- The code panel next to every algorithm now shows a real C++ function instead of mathematical pseudocode: bracket matching, binary search, linear search, two pointers, sliding window, and all six sorting algorithms.
- Every step's highlighted line was moved to the matching line of the C++ listing. Bracket matching and binary search export new `LINE` numbers; the other modules use the new numbers directly.
- All listings were compiled (g++ 13, `-Wall -Wextra`, no warnings) and tested against `std::sort` and brute force on random inputs before being added (about 670,000 checks). That check program is not in the repository.
- `CodeViewer` now defaults to the title "C++ code", uses a 12 px font and a narrower line-number column so the widest lines fit. The sorting page's columns were rebalanced for the same reason.
- New tests: every highlighted line of every algorithm is a real, non-blank line of its listing (9 tests), and browser tests that the listing is not cut off on a desktop screen for every algorithm (4 tests).
- Test totals: 317 unit tests in 18 files (9 new) and 32 browser tests (4 new).

## 0.5.0
- Searching section: linear search, two pointers (pair with a given sum) and sliding window (largest sum of k neighbours) on one page, built as one section.
- No new visualizer: the page reuses `ArrayStrip` unchanged, plus the engine, playback controls, code viewer and step explanation.
- New route, navigation link and home page link.
- New doc: SEARCHING. Updated: visualization system, module registry, known issues.
- 34 new tests (308 in total): 21 solver, 12 page, 1 app route. 6 new browser tests (28 in total).
- Found while testing: the list section and the list input had the same accessible name ("List"), so tools could not tell them apart. The section is now named "Array".

## 0.4.0
- Sorting section: bubble, selection, insertion, merge, quick and heap sort on one page with an algorithm picker, built as one section instead of one algorithm at a time.
- New `BarChart` visualizer (`src/visualizers/charts/`): bars with value and index, tones for active, done, marked and faded bars, and pointer captions.
- Engine, playback controls, code viewer and step explanation reused without changes.
- Hidden original positions in the recorder so stability can be tested.
- New route, navigation link and home page link.
- New doc: SORTING. Updated: visualization system, architecture, module registry, known issues.
- 90 new tests (274 in total): 71 sorting solver, 14 sorting page, 4 bar chart, 1 app route. 6 new browser tests (22 in total).
- The browser run and screenshots found no layout bugs on this page. Screenshots taken right after a click show colours mid-transition (150 ms), which looks like wrong colours but is not.

## 0.3.0
- Binary search module and page, built on the existing engine, playback controls and code viewer without changes to them.
- `StepExplanation` component extracted from the bracket matching page and used by both pages.
- `ArrayStrip` cells may grow wider, so combined pointer labels such as `L/M/H` fit.
- Shared `parseNumberList` moved to `src/utils/` and used by the calculator and binary search.
- Sort-the-list button for unsorted input.
- New route, navigation link and home page link.
- New docs: BINARY_SEARCH. Updated: visualization system (reuse table), architecture, module registry.
- 28 new tests (184 in total) and 16 browser tests, which were run for the first time in this version.
- Bugs found by running the browser tests and by looking at screenshots, all fixed:
  - Both algorithm pages stretched wider than a phone screen when the input was long (a 10 item list, or about 30 bracket characters). The two-column layout now uses `grid-cols-1`, so wide content scrolls inside its own box. The bracket page had this bug since 0.2.0.
  - The "top" label on the stack card overlapped the "index" text. It is now part of the card's row.
  - The longest pseudocode line was clipped on desktop. The code column is now slightly wider.
  - The floating calculator button covered the last lines of every page. The layout now leaves room under the content.
  - The navigation links wrapped mid-name on a phone. Each link now stays on one line.
  - The 32 bit buttons in the programmer calculator were about 20 px wide on a phone. They are now laid out 8 per row.
  - After `low` moved past the middle cell, binary search still highlighted and labelled it as the middle. It is now faded with the rest of the discarded half.
  - The playback speed menu had no clear name. It is now "Playback speed", which also removes a clash with the unit converter's "Speed" option.

## 0.2.0
- Execution engine: step format, pure playback reducer (play, pause, next, previous, reset, jump, speed), `useExecution` hook.
- Shared components: playback controls and a pseudocode viewer with an active line.
- Visualizers: array strip and stack.
- Bracket matching module and page: real stack trace, synchronized pseudocode, explanations, playback, examples, complexity notes, quick reference.
- New routes, navigation links and home page link for bracket matching.
- 68 new tests (156 in total).
- New docs: EXECUTION_ENGINE, VISUALIZATION_SYSTEM, BRACKET_MATCHING.

## 0.1.0
- Project foundation: Vite, React, TypeScript, Tailwind v4, React Router, Vitest, Playwright, Vercel config.
- Calculator module: scientific calculator (DEG/RAD, Ans, history), programmer calculator (8/16/32/64-bit, signed/unsigned, bitwise, shifts, arithmetic with overflow), unit converter (10 categories), math tools (GCD/LCM, primes, nPr/nCr, percentages, statistics, matrices).
- Floating calculator launcher with bottom sheet on small screens, focus handling, and state kept while closed.
- Dark mode for the calculator.
- math.js trimmed to the needed functions; calculator loads on demand.
