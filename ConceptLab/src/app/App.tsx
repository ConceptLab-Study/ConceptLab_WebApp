import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './routes/HomePage';
import { AboutPage } from './routes/AboutPage';
import { NotFoundPage } from './routes/NotFoundPage';

// Every page downloads only when it is opened (the calculator also brings math.js with it).
const CalculatorPage = lazy(() =>
  import('../modules/calculator/ui/CalculatorPanel').then((m) => ({ default: m.CalculatorPage })),
);

const LessonsIndexPage = lazy(() => import('../modules/lessons/LessonPages').then((m) => ({ default: m.LessonsIndexPage })));
const LessonPage = lazy(() => import('../modules/lessons/LessonPages').then((m) => ({ default: m.LessonPage })));

const pages = {
  bracket: lazy(() => import('../modules/algorithms/bracket-matching/BracketMatchingPage').then((m) => ({ default: m.BracketMatchingPage }))),
  binary: lazy(() => import('../modules/algorithms/binary-search/BinarySearchPage').then((m) => ({ default: m.BinarySearchPage }))),
  sorting: lazy(() => import('../modules/algorithms/sorting/SortingPage').then((m) => ({ default: m.SortingPage }))),
  searching: lazy(() => import('../modules/algorithms/searching/SearchingPage').then((m) => ({ default: m.SearchingPage }))),
  stacks: lazy(() => import('../modules/algorithms/stacks-queues/StacksQueuesPage').then((m) => ({ default: m.StacksQueuesPage }))),
  moreBasics: lazy(() => import('../modules/algorithms/more-basics/MoreBasicsPage').then((m) => ({ default: m.MoreBasicsPage }))),
  fibonacci: lazy(() => import('../modules/algorithms/fibonacci/FibonacciPage').then((m) => ({ default: m.FibonacciPage }))),
  hashing: lazy(() => import('../modules/algorithms/hashing/HashingPage').then((m) => ({ default: m.HashingPage }))),
  divide: lazy(() => import('../modules/algorithms/divide-conquer/DivideConquerPage').then((m) => ({ default: m.DivideConquerPage }))),
  translation: lazy(() => import('../modules/algorithms/address-translation/AddressTranslationPage').then((m) => ({ default: m.AddressTranslationPage }))),
  sync: lazy(() => import('../modules/algorithms/synchronization/SynchronizationPage').then((m) => ({ default: m.SynchronizationPage }))),
  descriptive: lazy(() => import('../modules/statistics/descriptive/DescriptivePage').then((m) => ({ default: m.DescriptivePage }))),
  probability: lazy(() => import('../modules/statistics/probability/ProbabilityPage').then((m) => ({ default: m.ProbabilityPage }))),
  distributions: lazy(() => import('../modules/statistics/distributions/DistributionsPage').then((m) => ({ default: m.DistributionsPage }))),
  estimation: lazy(() => import('../modules/statistics/estimation/EstimationPage').then((m) => ({ default: m.EstimationPage }))),
  hypothesis: lazy(() => import('../modules/statistics/hypothesis/HypothesisPage').then((m) => ({ default: m.HypothesisPage }))),
  regression: lazy(() => import('../modules/statistics/regression/RegressionPage').then((m) => ({ default: m.RegressionPage }))),
  advanced: lazy(() => import('../modules/statistics/advanced/AdvancedPage').then((m) => ({ default: m.AdvancedPage }))),
  calculus: lazy(() => import('../modules/math/calculus/CalculusPage').then((m) => ({ default: m.CalculusPage }))),
  multivariable: lazy(() => import('../modules/math/multivariable/MultivariablePage').then((m) => ({ default: m.MultivariablePage }))),
  linearalgebra: lazy(() => import('../modules/math/linear-algebra/LinearAlgebraPage').then((m) => ({ default: m.LinearAlgebraPage }))),
  bayesnet: lazy(() => import('../modules/statistics/bayesnet/BayesNetPage').then((m) => ({ default: m.BayesNetPage }))),
  bankers: lazy(() => import('../modules/algorithms/bankers/BankersPage').then((m) => ({ default: m.BankersPage }))),
  dp: lazy(() => import('../modules/algorithms/dp/DpPage').then((m) => ({ default: m.DpPage }))),
  strings: lazy(() => import('../modules/algorithms/string-matching/StringMatchingPage').then((m) => ({ default: m.StringMatchingPage }))),
  cpu: lazy(() => import('../modules/algorithms/cpu-scheduling/CpuSchedulingPage').then((m) => ({ default: m.CpuSchedulingPage }))),
  pages: lazy(() => import('../modules/algorithms/page-replacement/PageReplacementPage').then((m) => ({ default: m.PageReplacementPage }))),
  disk: lazy(() => import('../modules/algorithms/disk-scheduling/DiskSchedulingPage').then((m) => ({ default: m.DiskSchedulingPage }))),
  listMethods: lazy(() => import('../modules/algorithms/list-methods/ListMethodsPage').then((m) => ({ default: m.ListMethodsPage }))),
  numberTheory: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.NumberTheoryPage }))),
  logicSets: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.LogicSetsPage }))),
  counting: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.CountingPage }))),
  numberSystems: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.NumberSystemsPage }))),
  boolean: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.BooleanPage }))),
  sequential: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.SequentialPage }))),
  finiteAutomata: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.FiniteAutomataPage }))),
  grammars: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.GrammarsPage }))),
  treeMethods: lazy(() => import('../modules/algorithms/tree-methods/TreeMethodsPage').then((m) => ({ default: m.TreeMethodsPage }))),
  geometryMore: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.MoreGeometryPage }))),
  geometry: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.GeometryPage }))),
  neuralNetworks: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.NeuralNetworksPage }))),
  mlBasics: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.MlBasicsPage }))),
  osMore: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.MoreOsPage }))),
  dpMore: lazy(() => import('../modules/algorithms/discrete/pages').then((m) => ({ default: m.MoreDpPage }))),
  graphMethods: lazy(() => import('../modules/algorithms/graph-methods/GraphMethodsPage').then((m) => ({ default: m.GraphMethodsPage }))),
  treeProblems: lazy(() => import('../modules/algorithms/tree-methods/TreeMethodsPage').then((m) => ({ default: m.TreeProblemsPage }))),
  linkedLists: lazy(() => import('../modules/algorithms/linked-lists/LinkedListsPage').then((m) => ({ default: m.LinkedListsPage }))),
  trees: lazy(() => import('../modules/algorithms/trees/TreesPage').then((m) => ({ default: m.TreesPage }))),
  graphs: lazy(() => import('../modules/algorithms/graphs/GraphsPage').then((m) => ({ default: m.GraphsPage }))),
  custom: lazy(() => import('../modules/algorithms/custom/CustomPage').then((m) => ({ default: m.CustomPage }))),
  graphing: lazy(() => import('../modules/math/graphing/GraphingPage').then((m) => ({ default: m.GraphingPage }))),
  stringMethods: lazy(() => import('../modules/algorithms/string-methods/StringMethodsPage').then((m) => ({ default: m.StringMethodsPage }))),
  searchMethods: lazy(() => import('../modules/algorithms/search-methods/SearchMethodsPage').then((m) => ({ default: m.SearchMethodsPage }))),
  reorder: lazy(() => import('../modules/practice/ReorderPage').then((m) => ({ default: m.ReorderPage }))),
  practice: lazy(() => import('../modules/practice/PracticePage').then((m) => ({ default: m.PracticePage }))),
  compare: lazy(() => import('../modules/compare/ComparePage').then((m) => ({ default: m.ComparePage }))),
  memory: lazy(() => import('../modules/algorithms/memory-allocation/MemoryAllocationPage').then((m) => ({ default: m.MemoryAllocationPage }))),
};

const ROUTES: readonly (readonly [string, LazyExoticComponent<ComponentType>])[] = [
  ['algorithms/bracket-matching', pages.bracket],
  ['algorithms/function-graphs', pages.graphing],
  ['algorithms/search-methods', pages.searchMethods],
  ['algorithms/string-methods', pages.stringMethods],
  ['algorithms/reorder', pages.reorder],
  ['algorithms/practice', pages.practice],
  ['algorithms/stacks-queues', pages.stacks],
  ['algorithms/more-basics', pages.moreBasics],
  ['algorithms/fibonacci', pages.fibonacci],
  ['algorithms/binary-search', pages.binary],
  ['algorithms/searching', pages.searching],
  ['algorithms/sorting', pages.sorting],
  ['algorithms/string-matching', pages.strings],
  ['algorithms/dp', pages.dp],
  ['algorithms/hashing', pages.hashing],
  ['algorithms/divide-conquer', pages.divide],
  ['algorithms/bankers', pages.bankers],
  ['algorithms/descriptive-statistics', pages.descriptive],
  ['algorithms/probability', pages.probability],
  ['algorithms/distributions', pages.distributions],
  ['algorithms/estimation', pages.estimation],
  ['algorithms/hypothesis-testing', pages.hypothesis],
  ['algorithms/regression-anova', pages.regression],
  ['algorithms/advanced-statistics', pages.advanced],
  ['algorithms/bayes-network', pages.bayesnet],
  ['algorithms/calculus', pages.calculus],
  ['algorithms/multivariable', pages.multivariable],
  ['algorithms/linear-algebra', pages.linearalgebra],
  ['algorithms/address-translation', pages.translation],
  ['algorithms/synchronization', pages.sync],
  ['algorithms/linked-lists', pages.linkedLists],
  ['algorithms/tree-methods', pages.treeMethods],
  ['algorithms/tree-problems', pages.treeProblems],
  ['algorithms/graph-methods', pages.graphMethods],
  ['algorithms/dp-more', pages.dpMore],
  ['algorithms/os-more', pages.osMore],
  ['algorithms/ml-basics', pages.mlBasics],
  ['algorithms/neural-networks', pages.neuralNetworks],
  ['algorithms/geometry', pages.geometry],
  ['algorithms/geometry-more', pages.geometryMore],
  ['algorithms/finite-automata', pages.finiteAutomata],
  ['algorithms/grammars-turing', pages.grammars],
  ['algorithms/number-systems', pages.numberSystems],
  ['algorithms/boolean-minimisation', pages.boolean],
  ['algorithms/sequential-logic', pages.sequential],
  ['algorithms/number-theory', pages.numberTheory],
  ['algorithms/logic-sets', pages.logicSets],
  ['algorithms/counting', pages.counting],
  ['algorithms/list-methods', pages.listMethods],
  ['algorithms/trees', pages.trees],
  ['algorithms/graphs', pages.graphs],
  ['algorithms/cpu-scheduling', pages.cpu],
  ['algorithms/page-replacement', pages.pages],
  ['algorithms/disk-scheduling', pages.disk],
  ['algorithms/memory-allocation', pages.memory],
  ['algorithms/custom', pages.custom],
];

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route
          path="calculator"
          element={
            <Suspense fallback={<p className="p-4 text-slate-600">Loading calculator…</p>}>
              <CalculatorPage />
            </Suspense>
          }
        />
        <Route
          path="compare"
          element={
            <Suspense fallback={<p className="p-4 text-slate-600">Loading…</p>}>
              <pages.compare />
            </Suspense>
          }
        />
        <Route path="learn" element={<Suspense fallback={<p className="p-4 text-slate-600">Loading…</p>}><LessonsIndexPage /></Suspense>} />
        <Route path="learn/:id" element={<Suspense fallback={<p className="p-4 text-slate-600">Loading…</p>}><LessonPage /></Suspense>} />
        {ROUTES.map(([path, Page]) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<p className="p-4 text-slate-600">Loading…</p>}>
                <Page />
              </Suspense>
            }
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
