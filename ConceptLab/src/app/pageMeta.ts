import { ALGORITHM_PAGES } from './modules';
import { SITE } from './siteInfo';
import { lessonMeta } from '../modules/lessons/catalog';

export interface Meta { title: string; description: string }

const STATIC: Record<string, Meta> = {
  '/': { title: SITE.tagline, description: SITE.description },
  '/about': { title: 'About', description: 'Who made ConceptLab and how to get in touch.' },
  '/calculator': { title: 'Scientific calculator', description: 'A scientific calculator with fractions, statistics and a history. Runs in your browser.' },
  '/learn': { title: 'Lessons', description: 'Short lessons with the rules first, a worked example step by step and a question to try, each linked to a visualizer.' },
  '/compare': { title: 'Compare two algorithms', description: 'Run two algorithms side by side on the same input and see which does less work.' },
};

/** The title and description for an address, or null when the page does not exist. */
export function metaFor(pathname: string): Meta | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const fixed = STATIC[path];
  if (fixed) return fixed;
  const lesson = path.startsWith('/learn/') ? lessonMeta(path.slice(7)) : null;
  if (lesson) return { title: lesson.title, description: `${lesson.summary}. Lesson with the rules, a worked example and a question to try.` };
  const page = ALGORITHM_PAGES.find((p) => p.path === path);
  return page ? { title: page.title, description: `${page.blurb}. Step by step, with the code beside every step.` } : null;
}

export function documentTitle(meta: Meta | null, pathname: string): string {
  if (pathname === '/') return `ConceptLab: ${SITE.tagline}`;
  return meta ? `${meta.title} | ConceptLab` : 'Page not found | ConceptLab';
}
