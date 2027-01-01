import { beforeEach, describe, expect, it } from 'vitest';
import { readBookmarks, toggleBookmark } from './bookmarks';
import { documentTitle, metaFor } from './pageMeta';

describe('saved pages', () => {
  beforeEach(() => localStorage.clear());
  it('saves and removes a page', () => {
    expect(readBookmarks()).toEqual([]);
    expect(toggleBookmark('/algorithms/sorting')).toBe(true);
    expect(readBookmarks()).toEqual(['/algorithms/sorting']);
    expect(toggleBookmark('/algorithms/sorting')).toBe(false);
    expect(readBookmarks()).toEqual([]);
  });
  it('survives damaged storage', () => {
    localStorage.setItem('conceptlab-saved', '{oops');
    expect(readBookmarks()).toEqual([]);
    localStorage.setItem('conceptlab-saved', JSON.stringify(['/a', 3, null]));
    expect(readBookmarks()).toEqual(['/a']);
  });
});

describe('page titles', () => {
  it('gives each page its own title', () => {
    expect(metaFor('/algorithms/sorting')?.title).toBe('Sorting');
    expect(documentTitle(metaFor('/algorithms/sorting'), '/algorithms/sorting')).toBe('Sorting | ConceptLab');
    expect(metaFor('/algorithms/sorting/')?.title).toBe('Sorting');
    expect(metaFor('/compare')?.title).toBe('Compare two algorithms');
    expect(metaFor('/nope')).toBeNull();
    expect(documentTitle(null, '/nope')).toBe('Page not found | ConceptLab');
    expect(documentTitle(null, '/')).toMatch(/^ConceptLab:/);
  });
});
