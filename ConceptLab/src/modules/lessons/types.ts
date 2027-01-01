import type { CellTone } from '../../visualizers/arrays/ArrayStrip';

/** A row of cells drawn with the same array picture the visualizer pages use. */
export interface Picture { label: string; items: string[]; tones?: Record<number, CellTone>; pointers?: Record<number, string> }
export interface LessonStep { title: string; text: string; picture?: Picture }
export interface LessonBody {
  /** One or two sentences: what it is and what it is for. */
  intro: string;
  /** The complete rules, first, in plain words. */
  rules: string[];
  /** A real C++ function (lines up to 66 characters so it fits a phone). */
  code?: { title: string; lines: string[] };
  /** The example: the unsolved picture first, then the solution one step at a time. */
  example?: { problem: string; start: Picture; steps: LessonStep[]; result: string };
  /** A small table, for comparisons. */
  table?: { caption: string; head: string[]; rows: string[][] };
  /** Things worth knowing after the example (cost, mistakes, when to use it). */
  notes?: string[];
  /** A question to try, with its answer hidden until asked for. */
  question: { text: string; answer: string };
  /** The visualizer page where the reader can run the same thing on their own input. */
  tryIt: { path: string; label: string };
}
export interface LessonMeta { id: string; title: string; summary: string }
export interface Subject { id: string; title: string; blurb: string; lessons: readonly LessonMeta[] }
