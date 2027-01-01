import { DiscretePage } from './DiscretePage';
import { COUNTING } from './counting';
import { LOGIC_SETS } from './logic-sets';
import { NUMBER_THEORY } from './number-theory';
import { NUMBER_SYSTEMS } from './number-systems';
import { BOOLEAN } from './boolean';
import { SEQUENTIAL } from './sequential';
import { AUTOMATA_1 } from './automata';
import { AUTOMATA_2 } from './grammars';
import { DP_MORE } from './dp-more';
import { OS_MORE } from './os-more';
import { ML_METHODS } from './ai-ml';
import { NN_METHODS } from './ai-nn';
import { GEO_METHODS } from './geometry';
import { GEO2_METHODS } from './geometry-more';

export function NumberTheoryPage() {
  return <DiscretePage title="Number theory" intro="Divisors, primes and remainders: the greatest common divisor, modular inverses, the sieve of Eratosthenes, fast powers, prime factors and the Chinese remainder theorem." methods={NUMBER_THEORY} />;
}
export function LogicSetsPage() {
  return <DiscretePage title="Logic, sets and relations" intro="Truth tables and equivalent formulas, the usual set operations, all subsets of a set, and the properties of a relation with its transitive closure." methods={LOGIC_SETS} emptyText="Empty set (no elements)" />;
}
export function CountingPage() {
  return <DiscretePage title="Counting and graph degrees" intro="Choosing and arranging: Pascal's triangle, permutations and combinations listed in order, inclusion–exclusion, and which degree lists can belong to a graph." methods={COUNTING} />;
}
export function NumberSystemsPage() {
  return <DiscretePage title="Number systems and codes" intro="How computers write numbers: converting between bases, negative numbers in two's complement, binary addition with overflow, Gray code, and the Hamming code that repairs a flipped bit." methods={NUMBER_SYSTEMS} />;
}
export function BooleanPage() {
  return <DiscretePage title="Boolean minimisation" intro="Make a logic function shorter: the long standard forms, then Quine–McCluskey and the Karnaugh map to find the simplest sum of products." methods={BOOLEAN} />;
}
export function SequentialPage() {
  return <DiscretePage title="Flip-flops, counters and state machines" intro="Circuits with memory: how D, T, JK and SR flip-flops change at each clock pulse, how counters step, and a state machine that spots a bit pattern." methods={SEQUENTIAL} />;
}
export function FiniteAutomataPage() {
  return <DiscretePage title="Finite automata" intro="Machines with a handful of states: run a word through a DFA or an NFA, turn an NFA into a DFA with the subset construction, and shrink a DFA to its smallest form." methods={AUTOMATA_1} />;
}
export function GrammarsPage() {
  return <DiscretePage title="Regular expressions, grammars, stacks and Turing machines" intro="Past finite automata: a regular expression turned into an NFA, grammar parsing with the CYK table, a stack machine, and a Turing machine you can program with rules." methods={AUTOMATA_2} />;
}
export function MoreDpPage() {
  return <DiscretePage title="More dynamic programming" intro="Eight more problems solved by filling a table or a short list: counting coin sets, a knapsack and an LCS that use almost no memory, palindromes inside a string, splitting numbers into two equal halves, a fast increasing subsequence, word break and the best block of numbers." methods={DP_MORE} emptyText="Empty list" />;
}
export function MoreOsPage() {
  return <DiscretePage title="More operating systems" intro="Eight more operating-system topics: three page-replacement rules (Clock, LFU, NRU), Next Fit memory allocation, the buddy system, two kinds of multilevel queue scheduling, and Round Robin when switching between processes costs time." methods={OS_MORE} emptyText="Empty list" />;
}
export function MlBasicsPage() {
  return <DiscretePage title="AI and machine learning basics" intro="Eight classic machine-learning methods worked on tiny data, so every number can be followed: fitting a line by gradient descent, grouping points with k-means, classifying with nearest neighbours, the perceptron, the best split of a decision tree, naive Bayes, the scores that judge a classifier, and logistic regression. These are ordinary calculations, with no AI service involved." methods={ML_METHODS} emptyText="Empty list" />;
}
export function NeuralNetworksPage() {
  return <DiscretePage title="Neural network basics" intro="The pieces of a neural network, worked on tiny examples: one neuron, the common activation functions, a forward pass through a small network, backpropagation (how the network learns from its mistake), softmax with cross-entropy, and gradient descent on a curve to see what the learning rate does. These are ordinary calculations, with no AI service involved." methods={NN_METHODS} emptyText="Empty list" />;
}
export function GeometryPage() {
  return <DiscretePage title="Geometry basics" intro="Computational geometry on whole-number points, drawn on a small grid and worked step by step: whether two segments cross, the area of a polygon, the convex hull, whether a point is inside a polygon, the line through two points and the distance to it, triangle kinds, convexity, and counting whole-number points with Pick's theorem. All tests use whole-number cross products, so there is no rounding." methods={GEO_METHODS} emptyText="No points" />;
}
export function MoreGeometryPage() {
  return <DiscretePage title="More geometry" intro="Six more geometry topics on whole-number points, drawn on a grid: the closest pair and the farthest pair, the circle through three points, how two circles meet, the balance point (centroid) of a polygon, and a line sweep that counts crossings of horizontal and vertical segments." methods={GEO2_METHODS} emptyText="No points" />;
}
