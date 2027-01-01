import type { Subject } from './types';

/**
 * The lessons that exist, in reading order. Only titles and one-line summaries live here, so the menu,
 * search and page titles stay small; the lesson text is loaded when a lesson is opened (see `loadLesson`).
 * Each lesson entry stays on one line so scripts/meta-pages.mjs can read it.
 */
export const SUBJECTS: readonly Subject[] = [
  {
    id: 'searching-sorting',
    title: 'Searching and sorting',
    blurb: 'Finding a value in a list and putting a list in order, from the simple methods to the fast ones.',
    lessons: [
      { id: 'linear-search', title: 'Linear search', summary: 'Look at every item in turn until you find the one you want' },
      { id: 'binary-search', title: 'Binary search', summary: 'Find a value in a sorted list by halving the part still in play' },
      { id: 'bubble-sort', title: 'Bubble sort', summary: 'Swap neighbours that are in the wrong order, pass after pass' },
      { id: 'selection-sort', title: 'Selection sort', summary: 'Pick the smallest remaining item and put it next' },
      { id: 'insertion-sort', title: 'Insertion sort', summary: 'Slide each item back into the sorted part, like sorting playing cards' },
      { id: 'merge-sort', title: 'Merge sort', summary: 'Split in halves, sort each half, then merge them' },
      { id: 'quick-sort', title: 'Quick sort', summary: 'Choose a pivot, put smaller items before it and bigger after it' },
      { id: 'choosing-a-sort', title: 'Choosing a sorting method', summary: 'Compare the speed, memory and stability of the sorts' },
    ],
  },
];

export const LESSONS = SUBJECTS.flatMap((s) => s.lessons.map((l) => ({ ...l, subject: s.id, subjectTitle: s.title })));
export const lessonMeta = (id: string) => LESSONS.find((l) => l.id === id) ?? null;
export const neighbours = (id: string) => {
  const i = LESSONS.findIndex((l) => l.id === id);
  return { prev: i > 0 ? LESSONS[i - 1] : null, next: i >= 0 && i < LESSONS.length - 1 ? LESSONS[i + 1] : null };
};
