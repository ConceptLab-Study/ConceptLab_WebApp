import { Component, type ReactNode } from 'react';

/** Catches a crash inside one page, so the header and menus keep working and the reader can try again. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-1 text-2xl font-bold">This page stopped working</h1>
        <p className="mt-2 text-slate-700">Your saved pages and settings are not affected. Reload to try again, or choose another page from the menu.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-md bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-600">Reload the page</button>
      </main>
    );
  }
}
