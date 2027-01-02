import type { ComponentType } from 'react';

/**
 * The one place that lists every subject and page. The menus, the home page, the routes, search,
 * the page titles and the tests all read it. To add a subject such as Computer Networks, follow
 * docs/ADDING_A_SUBJECT.md.
 */

/** The broad areas that the subject menu is organised by, in menu order. */
export const AREAS = ['Programming and algorithms', 'Computer systems', 'Mathematics and statistics', 'Theory and AI', 'Practice'] as const;
export type Area = (typeof AREAS)[number];

/** Every subject, in the order it is shown. */
export const SUBJECTS = [
  { name: 'Basics', area: 'Programming and algorithms', blurb: 'Stacks, recursion and the ideas everything else builds on.' },
  { name: 'Data structures', area: 'Programming and algorithms', blurb: 'Lists, trees and hash tables, drawn as they change.' },
  { name: 'Searching and sorting', area: 'Programming and algorithms', blurb: 'Compare how many steps each method really takes.' },
  { name: 'Dynamic programming', area: 'Programming and algorithms', blurb: 'Fill the table cell by cell and trace the answer back.' },
  { name: 'Graphs', area: 'Programming and algorithms', blurb: 'Shortest paths, spanning trees and orderings.' },
  { name: 'Operating systems', area: 'Computer systems', blurb: 'Scheduling, memory, deadlock and synchronization.' },
  { name: 'Statistics', area: 'Mathematics and statistics', blurb: 'From the mean to hypothesis tests and Bayesian networks.' },
  { name: 'Mathematics', area: 'Mathematics and statistics', blurb: 'Calculus, multivariable calculus and linear algebra, drawn step by step.' },
  { name: 'Discrete maths', area: 'Mathematics and statistics', blurb: 'Number theory, logic, sets, relations and counting.' },
  { name: 'Digital logic', area: 'Computer systems', blurb: 'Number codes, Boolean simplification, flip-flops and counters.' },
  { name: 'Theory of Automata', area: 'Theory and AI', blurb: 'DFA, NFA, regular expressions, grammars and Turing machines.' },
  { name: 'AI and machine learning', area: 'Theory and AI', blurb: 'Gradient descent, clustering, classifiers and how to score them, on tiny data.' },
  { name: 'Geometry', area: 'Programming and algorithms', blurb: 'Points, lines and polygons: crossings, area, hull and counting, drawn and worked step by step.' },
  { name: 'Practice', area: 'Practice', blurb: 'Reorder shuffled code and predict what a program does next.' },
  { name: 'Your own code', area: 'Practice', blurb: 'Paste your own algorithm and watch every line run, step by step.' },
] as const satisfies readonly { name: string; area: Area; blurb: string }[];

export type SubjectName = (typeof SUBJECTS)[number]['name'];

export interface PageEntry {
  path: string;
  title: string;
  group: SubjectName;
  /** One line about the page. Keep it before `load`: scripts/meta-pages.mjs reads it. */
  blurb: string;
  /** Downloads the page component the first time the page is opened. */
  load: () => Promise<ComponentType>;
}

export const GROUPS: readonly SubjectName[] = SUBJECTS.map((s) => s.name);

/** The subjects of one area that have at least one page. */
export const subjectsIn = (area: Area) => SUBJECTS.filter((s) => s.area === area && ALGORITHM_PAGES.some((p) => p.group === s.name));

export const pagesIn = (group: SubjectName) => ALGORITHM_PAGES.filter((p) => p.group === group);

export const ALGORITHM_PAGES: readonly PageEntry[] = [
  { path: '/algorithms/bracket-matching', title: 'Bracket matching', group: 'Basics', blurb: 'Check brackets with a stack', load: () => import('../modules/algorithms/bracket-matching/BracketMatchingPage').then((m) => m.BracketMatchingPage) },
  { path: '/algorithms/stacks-queues', title: 'Stacks and queues', group: 'Basics', blurb: 'Push, pop, enqueue, infix to postfix, evaluation', load: () => import('../modules/algorithms/stacks-queues/StacksQueuesPage').then((m) => m.StacksQueuesPage) },
  { path: '/algorithms/more-basics', title: 'More basics', group: 'Basics', blurb: 'Deque, circular queue, heap, monotonic stack, fast Fibonacci', load: () => import('../modules/algorithms/more-basics/MoreBasicsPage').then((m) => m.MoreBasicsPage) },
  { path: '/algorithms/fibonacci', title: 'Fibonacci', group: 'Basics', blurb: 'Recursion, memoization and a table', load: () => import('../modules/algorithms/fibonacci/FibonacciPage').then((m) => m.FibonacciPage) },
  { path: '/algorithms/divide-conquer', title: 'Divide and conquer', group: 'Basics', blurb: 'Fast power, maximum subarray, inversions, closest pair, Karatsuba', load: () => import('../modules/algorithms/divide-conquer/DivideConquerPage').then((m) => m.DivideConquerPage) },
  { path: '/algorithms/linked-lists', title: 'Linked lists', group: 'Data structures', blurb: 'Insert, delete, reverse, middle, cycle detection, merge', load: () => import('../modules/algorithms/linked-lists/LinkedListsPage').then((m) => m.LinkedListsPage) },
  { path: '/algorithms/number-theory', title: 'Number theory', group: 'Discrete maths', blurb: 'GCD, modular inverse, sieve, fast power, factors, remainders', load: () => import('../modules/algorithms/discrete/screens/NumberTheoryPage').then((m) => m.NumberTheoryPage) },
  { path: '/algorithms/logic-sets', title: 'Logic, sets and relations', group: 'Discrete maths', blurb: 'Truth tables, equivalence, sets, power set, relations', load: () => import('../modules/algorithms/discrete/screens/LogicSetsPage').then((m) => m.LogicSetsPage) },
  { path: '/algorithms/counting', title: 'Counting and graph degrees', group: 'Discrete maths', blurb: "Pascal's triangle, permutations, combinations, inclusion-exclusion", load: () => import('../modules/algorithms/discrete/screens/CountingPage').then((m) => m.CountingPage) },
  { path: '/algorithms/number-systems', title: 'Number systems and codes', group: 'Digital logic', blurb: "Base conversion, two's complement, overflow, Gray code, Hamming code", load: () => import('../modules/algorithms/discrete/screens/NumberSystemsPage').then((m) => m.NumberSystemsPage) },
  { path: '/algorithms/boolean-minimisation', title: 'Boolean minimisation', group: 'Digital logic', blurb: 'Minterms, Quine-McCluskey, Karnaugh map', load: () => import('../modules/algorithms/discrete/screens/BooleanPage').then((m) => m.BooleanPage) },
  { path: '/algorithms/sequential-logic', title: 'Flip-flops, counters and state machines', group: 'Digital logic', blurb: 'D, T, JK, SR, counters, sequence detector', load: () => import('../modules/algorithms/discrete/screens/SequentialPage').then((m) => m.SequentialPage) },
  { path: '/algorithms/geometry-more', title: 'More geometry', group: 'Geometry', blurb: 'Closest and farthest pair, circles, centroid, line sweep', load: () => import('../modules/algorithms/discrete/screens/MoreGeometryPage').then((m) => m.MoreGeometryPage) },
  { path: '/algorithms/geometry', title: 'Geometry basics', group: 'Geometry', blurb: 'Segment crossing, polygon area, convex hull, point in polygon, Pick\'s theorem', load: () => import('../modules/algorithms/discrete/screens/GeometryPage').then((m) => m.GeometryPage) },
  { path: '/algorithms/neural-networks', title: 'Neural network basics', group: 'AI and machine learning', blurb: 'Neuron, activations, forward pass, backpropagation, softmax', load: () => import('../modules/algorithms/discrete/screens/NeuralNetworksPage').then((m) => m.NeuralNetworksPage) },
  { path: '/algorithms/ml-basics', title: 'AI and machine learning basics', group: 'AI and machine learning', blurb: 'Gradient descent, k-means, nearest neighbours, perceptron, decision tree, naive Bayes', load: () => import('../modules/algorithms/discrete/screens/MlBasicsPage').then((m) => m.MlBasicsPage) },
  { path: '/algorithms/finite-automata', title: 'Finite automata', group: 'Theory of Automata', blurb: 'DFA, NFA, subset construction, minimisation', load: () => import('../modules/algorithms/discrete/screens/FiniteAutomataPage').then((m) => m.FiniteAutomataPage) },
  { path: '/algorithms/grammars-turing', title: 'Regex, grammars, stacks and Turing machines', group: 'Theory of Automata', blurb: 'Thompson NFA, CYK, pushdown automaton, Turing machine', load: () => import('../modules/algorithms/discrete/screens/GrammarsPage').then((m) => m.GrammarsPage) },
  { path: '/algorithms/graph-methods', title: 'More graph algorithms', group: 'Graphs', blurb: 'Floyd-Warshall, union-find, bridges, SCC, max flow, A*, heap Dijkstra and Prim', load: () => import('../modules/algorithms/graph-methods/GraphMethodsPage').then((m) => m.GraphMethodsPage) },
  { path: '/algorithms/tree-methods', title: 'More trees', group: 'Data structures', blurb: 'BST to AVL, AVL delete, segment tree, Fenwick tree', load: () => import('../modules/algorithms/tree-methods/TreeMethodsPage').then((m) => m.TreeMethodsPage) },
  { path: '/algorithms/tree-problems', title: 'Red-black trees, B-trees and tree problems', group: 'Data structures', blurb: 'Red-black insert, B-tree, search-tree check, LCA, diameter, Morris', load: () => import('../modules/algorithms/tree-methods/TreeMethodsPage').then((m) => m.TreeProblemsPage) },
  { path: '/algorithms/hashing', title: 'Hashing', group: 'Data structures', blurb: 'Chaining, linear and quadratic probing', load: () => import('../modules/algorithms/hashing/HashingPage').then((m) => m.HashingPage) },
  { path: '/algorithms/list-methods', title: 'More linked lists', group: 'Data structures', blurb: 'Remove n-th from end, palindrome, doubly, circular, LRU cache', load: () => import('../modules/algorithms/list-methods/ListMethodsPage').then((m) => m.ListMethodsPage) },
  { path: '/algorithms/trees', title: 'Trees', group: 'Data structures', blurb: 'Traversals, BST search, insert, delete, AVL rotations', load: () => import('../modules/algorithms/trees/TreesPage').then((m) => m.TreesPage) },
  { path: '/algorithms/binary-search', title: 'Binary search', group: 'Searching and sorting', blurb: 'Halve a sorted list each step', load: () => import('../modules/algorithms/binary-search/BinarySearchPage').then((m) => m.BinarySearchPage) },
  { path: '/algorithms/searching', title: 'Searching', group: 'Searching and sorting', blurb: 'Linear search, two pointers, sliding window', load: () => import('../modules/algorithms/searching/SearchingPage').then((m) => m.SearchingPage) },
  { path: '/algorithms/search-methods', title: 'More ways to search', group: 'Searching and sorting', blurb: 'Jump, interpolation, exponential, first and last copy, rotated list, search on the answer', load: () => import('../modules/algorithms/search-methods/SearchMethodsPage').then((m) => m.SearchMethodsPage) },
  { path: '/algorithms/string-methods', title: 'More string tools', group: 'Searching and sorting', blurb: 'Z algorithm, Boyer-Moore-Horspool, Manacher, trie, Aho-Corasick', load: () => import('../modules/algorithms/string-methods/StringMethodsPage').then((m) => m.StringMethodsPage) },
  { path: '/algorithms/sorting', title: 'Sorting', group: 'Searching and sorting', blurb: 'Bubble, selection, insertion, merge, quick, heap, shell, counting, radix, bucket', load: () => import('../modules/algorithms/sorting/SortingPage').then((m) => m.SortingPage) },
  { path: '/algorithms/string-matching', title: 'String matching', group: 'Searching and sorting', blurb: 'KMP and Rabin-Karp', load: () => import('../modules/algorithms/string-matching/StringMatchingPage').then((m) => m.StringMatchingPage) },
  { path: '/algorithms/dp-more', title: 'More dynamic programming', group: 'Dynamic programming', blurb: 'Coin ways, one-row knapsack, palindromes, partition, fast LIS, word break, Kadane', load: () => import('../modules/algorithms/discrete/screens/MoreDpPage').then((m) => m.MoreDpPage) },
  { path: '/algorithms/dp', title: 'Dynamic programming', group: 'Dynamic programming', blurb: 'Knapsack, LCS, edit distance, coin change', load: () => import('../modules/algorithms/dp/DpPage').then((m) => m.DpPage) },
  { path: '/algorithms/graphs', title: 'Graphs', group: 'Graphs', blurb: 'BFS, DFS, Dijkstra, Bellman-Ford, Prim, Kruskal, topological sort', load: () => import('../modules/algorithms/graphs/GraphsPage').then((m) => m.GraphsPage) },
  { path: '/algorithms/cpu-scheduling', title: 'CPU scheduling', group: 'Operating systems', blurb: 'FCFS, SJF, SRTF, Priority, Round Robin', load: () => import('../modules/algorithms/cpu-scheduling/CpuSchedulingPage').then((m) => m.CpuSchedulingPage) },
  { path: '/algorithms/page-replacement', title: 'Page replacement', group: 'Operating systems', blurb: 'FIFO, LRU, Optimal', load: () => import('../modules/algorithms/page-replacement/PageReplacementPage').then((m) => m.PageReplacementPage) },
  { path: '/algorithms/disk-scheduling', title: 'Disk scheduling', group: 'Operating systems', blurb: 'FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK', load: () => import('../modules/algorithms/disk-scheduling/DiskSchedulingPage').then((m) => m.DiskSchedulingPage) },
  { path: '/algorithms/bankers', title: "Banker's algorithm", group: 'Operating systems', blurb: 'Safe state check and resource requests', load: () => import('../modules/algorithms/bankers/BankersPage').then((m) => m.BankersPage) },
  { path: '/algorithms/address-translation', title: 'Paging and segmentation', group: 'Operating systems', blurb: 'Page tables, TLB, base and limit', load: () => import('../modules/algorithms/address-translation/AddressTranslationPage').then((m) => m.AddressTranslationPage) },
  { path: '/algorithms/synchronization', title: 'Synchronization', group: 'Operating systems', blurb: 'Semaphores, producer-consumer, dining philosophers', load: () => import('../modules/algorithms/synchronization/SynchronizationPage').then((m) => m.SynchronizationPage) },
  { path: '/algorithms/descriptive-statistics', title: 'Descriptive statistics', group: 'Statistics', blurb: 'Mean, median, variance, quartiles, z-scores, correlation', load: () => import('../modules/statistics/descriptive/DescriptivePage').then((m) => m.DescriptivePage) },
  { path: '/algorithms/probability', title: 'Probability', group: 'Statistics', blurb: 'Counting, Bayes\' rule, joint tables, expected value', load: () => import('../modules/statistics/probability/ProbabilityPage').then((m) => m.ProbabilityPage) },
  { path: '/algorithms/distributions', title: 'Distributions', group: 'Statistics', blurb: 'Binomial, Poisson, normal, t, chi-square, F and the CLT', load: () => import('../modules/statistics/distributions/DistributionsPage').then((m) => m.DistributionsPage) },
  { path: '/algorithms/estimation', title: 'Estimation', group: 'Statistics', blurb: 'Confidence intervals and sample size', load: () => import('../modules/statistics/estimation/EstimationPage').then((m) => m.EstimationPage) },
  { path: '/algorithms/hypothesis-testing', title: 'Hypothesis testing', group: 'Statistics', blurb: 'z, t, proportion and chi-square tests, power', load: () => import('../modules/statistics/hypothesis/HypothesisPage').then((m) => m.HypothesisPage) },
  { path: '/algorithms/regression-anova', title: 'Regression and ANOVA', group: 'Statistics', blurb: 'Fit a line, two predictors, compare group means', load: () => import('../modules/statistics/regression/RegressionPage').then((m) => m.RegressionPage) },
  { path: '/algorithms/advanced-statistics', title: 'Advanced statistics', group: 'Statistics', blurb: 'Rank tests, maximum likelihood, Bayesian updating, Markov chains', load: () => import('../modules/statistics/advanced/AdvancedPage').then((m) => m.AdvancedPage) },
  { path: '/algorithms/bayes-network', title: 'Bayesian network', group: 'Statistics', blurb: 'Query by enumeration and d-separation', load: () => import('../modules/statistics/bayesnet/BayesNetPage').then((m) => m.BayesNetPage) },
  { path: '/algorithms/calculus', title: 'Calculus', group: 'Mathematics', blurb: 'Limits, derivatives, extrema, integrals, Newton, Taylor', load: () => import('../modules/math/calculus/CalculusPage').then((m) => m.CalculusPage) },
  { path: '/algorithms/multivariable', title: 'Multivariable calculus', group: 'Mathematics', blurb: 'Gradient, critical points, descent, double integrals, Lagrange', load: () => import('../modules/math/multivariable/MultivariablePage').then((m) => m.MultivariablePage) },
  { path: '/algorithms/linear-algebra', title: 'Linear algebra', group: 'Mathematics', blurb: 'Elimination, determinant, inverse, LU, eigenvalues, vectors', load: () => import('../modules/math/linear-algebra/LinearAlgebraPage').then((m) => m.LinearAlgebraPage) },
  { path: '/algorithms/function-graphs', title: 'Function graphs', group: 'Mathematics', blurb: 'Plot up to four formulas, find roots, peaks and where curves meet', load: () => import('../modules/math/graphing/GraphingPage').then((m) => m.GraphingPage) },
  { path: '/algorithms/reorder', title: 'Put the algorithm in order', group: 'Practice', blurb: 'Shuffled lines of a short program: put them back in order', load: () => import('../modules/practice/ReorderPage').then((m) => m.ReorderPage) },
  { path: '/algorithms/practice', title: 'Practice: be the computer', group: 'Practice', blurb: 'Predict the next line or the next value, then see what the program did', load: () => import('../modules/practice/PracticePage').then((m) => m.PracticePage) },
  { path: '/algorithms/custom', title: 'Your own algorithm', group: 'Your own code', blurb: 'Paste C++ or JavaScript style code and step through it line by line', load: () => import('../modules/algorithms/custom/CustomPage').then((m) => m.CustomPage) },
  { path: '/algorithms/os-more', title: 'More operating systems', group: 'Operating systems', blurb: 'Clock, LFU, NRU, Next Fit, buddy system, multilevel queues, switch cost', load: () => import('../modules/algorithms/discrete/screens/MoreOsPage').then((m) => m.MoreOsPage) },
  { path: '/algorithms/memory-allocation', title: 'Memory allocation', group: 'Operating systems', blurb: 'First, Best and Worst Fit', load: () => import('../modules/algorithms/memory-allocation/MemoryAllocationPage').then((m) => m.MemoryAllocationPage) },
];
