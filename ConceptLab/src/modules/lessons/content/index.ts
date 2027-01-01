import type { LessonBody } from '../types';

/** The text of each lesson, loaded only when the lesson is opened. */
const LOADERS: Record<string, () => Promise<Record<string, LessonBody>>> = {
  'searching-sorting': () => import('./searching-sorting').then((m) => m.LESSON_BODIES),
};

export async function loadLesson(subject: string, id: string): Promise<LessonBody | null> {
  const load = LOADERS[subject];
  if (!load) return null;
  return (await load())[id] ?? null;
}
