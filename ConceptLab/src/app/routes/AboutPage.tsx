import { Link } from 'react-router-dom';
import { ALGORITHM_PAGES, GROUPS } from '../modules';
import { Logo } from '../components/Logo';
import { SITE } from '../siteInfo';

const KEYS: [string, string][] = [['←  →', 'Previous and next step'], ['Space', 'Play or pause'], ['Esc', 'Close the calculator or the menu']];
const PLANNED = ['Computer networks', 'Computer architecture'];

const h2 = 'text-xl font-semibold';

export function AboutPage() {
  const creators = [SITE.creator, SITE.creator2];
  return (
    <main className="mx-auto max-w-3xl space-y-10 px-4 py-10">
      <header className="flex items-center gap-4 border-b border-slate-200 pb-5">
        <Logo size={56} />
        <div>
          <p className="eyebrow">Learn. Practice. Excel.</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">About ConceptLab</h1>
          <p className="mt-1 text-slate-600">{SITE.description}</p>
        </div>
      </header>

      <section aria-label="What it is" className="space-y-3">
        <h2 className={h2}>What it is</h2>
        <p className="text-slate-700">
          ConceptLab is a free study tool for computer science and maths students. Most sites give you the final answer. ConceptLab shows the
          route: a picture of the data, the C++ line that is running (on the algorithm solvers), and a plain explanation of why it just happened, all moving together.
          It has {ALGORITHM_PAGES.length} solver pages in {GROUPS.length} subjects, plus a calculator.
        </p>
      </section>

      <section aria-label="How to use it" className="space-y-3">
        <h2 className={h2}>How to use it</h2>
        <ol className="list-decimal space-y-1 pl-5 text-slate-700">
          <li>Open a solver from the menu or the home page and pick an algorithm.</li>
          <li>Type your own input, or press one of the example buttons.</li>
          <li>Step through the run, or press Play. Drag the slider to jump.</li>
        </ol>
        <table className="mt-2 w-full max-w-md border-collapse text-sm">
          <caption className="sr-only">Keyboard shortcuts</caption>
          <tbody>
            {KEYS.map(([k, what]) => (
              <tr key={k} className="border-b border-slate-200">
                <th scope="row" className="py-2 pr-4 text-left"><kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-xs">{k}</kbd></th>
                <td className="py-2 text-slate-700">{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-label="How it stays correct" className="space-y-3">
        <h2 className={h2}>How the answers are kept correct</h2>
        <ul className="list-disc space-y-1 pl-5 text-slate-700">
          <li>Each solver is tested against independent calculations on random inputs.</li>
          <li>The C++ shown with each step is real code. For most solvers it was compiled and compared with the page on thousands of random cases.</li>
          <li>When something is simplified or left out, it is written down in the project notes rather than hidden.</li>
        </ul>
      </section>

      <section aria-label="Privacy" className="space-y-3">
        <h2 className={h2}>Privacy</h2>
        <p className="text-slate-700">
          Everything runs in your browser: there are no accounts and no sign-in. A few things are remembered in this browser only: your theme
          and code language, saved pages, calculator history and settings, when you last sent a report, and your API key if you use the optional AI tool.
        </p>
        <p className="text-slate-700">
          Something leaves your browser in two cases, both only when you choose it. A problem report sends your answers, the page link and your
          device type through an email service (or opens them in Gmail). The optional AI button on "Your own algorithm" sends the code you give it to Anthropic with your key.
        </p>
      </section>

      <section aria-label="Planned" className="space-y-3">
        <h2 className={h2}>Planned next</h2>
        <ul className="list-disc space-y-1 pl-5 text-slate-700">{PLANNED.map((p) => <li key={p}>{p}</li>)}</ul>
      </section>

      <section aria-label="About the creators" className="space-y-4">
        <h2 className={h2}>Meet the creators</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {creators.map((creator) => {
            const links = Object.entries(creator.links).filter(([, v]) => v);

            return (
              <div key={creator.name} className="card space-y-3 p-5">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{creator.name}</h3>
                  <p className="text-sm text-slate-600">{creator.role}</p>
                </div>

                {links.length > 0 && (
                  <p className="flex flex-wrap gap-4 text-sm">
                    {links.map(([k, v]) =>
                      k === 'email' ? (
                        <span key={k} className="flex flex-wrap items-center gap-x-2">
                          <a
                            className="font-medium text-brand-text underline underline-offset-2"
                            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(v)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Email
                          </a>
                          <span className="text-slate-700">{v}</span>
                        </span>
                      ) : (
                        <a key={k} className="font-medium text-brand-text underline underline-offset-2" href={v}>
                          {k === 'github' ? 'GitHub' : 'LinkedIn'}
                        </a>
                      )
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-sm text-slate-600">
          ConceptLab started as a way to see every step of the problems taught in class,
          and it grows one subject at a time.
        </p>
      </section>

      <p><Link to="/" className="font-medium text-brand-text underline underline-offset-2">Back to the home page</Link></p>
    </main>
  );
}