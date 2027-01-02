import { describe, expect, it } from 'vitest';

// Shared code must not depend on a subject. A new subject should never need a change here.
const shared = import.meta.glob(['../components/**/*.{ts,tsx}', '../visualizers/**/*.{ts,tsx}', '../engine/**/*.{ts,tsx}', '../utils/**/*.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Older drawings that still read a type or a number formatter from their subject. Do not add to this list. */
const KNOWN = [
  '../visualizers/charts/MathPlots.tsx',
  '../visualizers/charts/StatPlot.tsx',
  '../visualizers/charts/VizPlot.tsx',
  '../visualizers/tables/HashTable.tsx',
  '../visualizers/tables/SyncBoard.tsx',
  '../visualizers/tables/TranslationTable.tsx',
];

describe('module boundaries', () => {
  it('shared code does not import from subject modules', () => {
    const offenders = Object.entries(shared)
      .filter(([path, text]) => !path.includes('.test.') && /from ['"](\.\.\/)+modules\//.test(text))
      .map(([path]) => path)
      .sort();
    expect(offenders).toEqual(KNOWN);
  });
});
