import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './routes/HomePage';
import { AboutPage } from './routes/AboutPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { ALGORITHM_PAGES } from './modules';

// Every page downloads only when it is opened (the calculator also brings math.js with it).
const CalculatorPage = lazy(() =>
  import('../modules/calculator/ui/CalculatorPanel').then((m) => ({ default: m.CalculatorPage })),
);

const LessonsIndexPage = lazy(() => import('../modules/lessons/LessonPages').then((m) => ({ default: m.LessonsIndexPage })));
const LessonPage = lazy(() => import('../modules/lessons/LessonPages').then((m) => ({ default: m.LessonPage })));

const ComparePage = lazy(() => import('../modules/compare/ComparePage').then((m) => ({ default: m.ComparePage })));

// One route per registry entry.
const ROUTES = ALGORITHM_PAGES.map((p) => [p.path.slice(1), lazy(() => p.load().then((c) => ({ default: c })))] as const);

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
              <ComparePage />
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
