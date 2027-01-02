import { GUIDES } from '../beginnerGuides';

/** A slim, collapsed bar above a page. Opened, it gives the goal, a real-life picture, the new words and what to watch. */
export function BeginnerGuide({ path }: { path: string }) {
  const g = GUIDES[path.replace(/\/+$/, '')];
  if (!g) return null;
  return (
    <div className="mx-auto max-w-4xl px-4 pt-4">
      <details className="rounded-md border border-brand-300 bg-brand-50 text-slate-900">
        <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
          New to this? Read the plain-English guide
        </summary>
        <section aria-label="Beginner guide" className="space-y-3 border-t border-brand-200 px-3 py-3 text-sm">
          <p><span className="font-semibold">The goal. </span>{g.goal}</p>
          <p><span className="font-semibold">A picture from real life. </span>{g.picture}</p>
          <div>
            <h2 className="font-semibold">Words you will see</h2>
            <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
              {g.words.map(([term, meaning]) => (
                <div key={term}><dt className="inline font-medium">{term}: </dt><dd className="inline text-slate-700">{meaning}</dd></div>
              ))}
            </dl>
          </div>
          <p><span className="font-semibold">What to watch. </span>{g.watch}</p>
          <p><span className="font-semibold">Try this. </span>{g.tryThis}</p>
        </section>
      </details>
    </div>
  );
}
