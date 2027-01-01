import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LESSONS, SUBJECTS, lessonMeta, neighbours } from '../catalog';
import { loadLesson } from '../content';
import { LessonPage, LessonsIndexPage } from '../LessonPages';
import { ALGORITHM_PAGES } from '../../../app/modules';
import { BINARY_DATA, BUBBLE_DATA, INSERTION_DATA, LINEAR_DATA, MERGE_DATA, QUICK_DATA, SELECTION_DATA } from '../content/searching-sorting';
import { metaFor } from '../../../app/pageMeta';

const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
const last = (s: { picture?: { items: string[] } }[]) => s.filter((x) => x.picture).at(-1)!.picture!.items.map(Number);

describe('lesson catalogue', () => {
  it('has unique ids, a body for every lesson, and a try-it link to a real page', async () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    const real = new Set([...ALGORITHM_PAGES.map((p) => p.path), '/compare', '/calculator']);
    for (const s of SUBJECTS) for (const l of s.lessons) {
      const b = await loadLesson(s.id, l.id);
      expect(b, l.id).not.toBeNull();
      expect(real.has(b!.tryIt.path), `${l.id} links to ${b!.tryIt.path}`).toBe(true);
      expect(b!.rules.length).toBeGreaterThan(1);
      expect(b!.question.answer.length).toBeGreaterThan(10);
      b!.code?.lines.forEach((ln) => expect(ln.length, `${l.id}: ${ln}`).toBeLessThanOrEqual(66));
    }
  });
  it('previous and next follow the reading order, and meta is found', () => {
    expect(neighbours('linear-search').prev).toBeNull();
    expect(neighbours('linear-search').next?.id).toBe('binary-search');
    expect(neighbours(LESSONS.at(-1)!.id).next).toBeNull();
    expect(lessonMeta('nope')).toBeNull();
    expect(metaFor('/learn/bubble-sort')?.title).toBe('Bubble sort');
    expect(metaFor('/learn/zzz')).toBeNull();
    expect(metaFor('/learn')?.title).toBe('Lessons');
  });
});

describe('worked examples are real', () => {
  it('sorting lessons end with the sorted list', async () => {
    const cases: [string, number[]][] = [['bubble-sort', BUBBLE_DATA], ['selection-sort', SELECTION_DATA], ['insertion-sort', INSERTION_DATA], ['merge-sort', MERGE_DATA], ['quick-sort', QUICK_DATA]];
    for (const [id, data] of cases) {
      const b = (await loadLesson('searching-sorting', id))!;
      expect(last(b.example!.steps), id).toEqual(sorted(data));
      expect(b.example!.result).toContain(`[${sorted(data).join(', ')}]`);
    }
  });
  it('searching lessons find the right position', async () => {
    const lin = (await loadLesson('searching-sorting', 'linear-search'))!;
    expect(lin.example!.result).toContain(`position ${LINEAR_DATA.a.indexOf(LINEAR_DATA.target)}`);
    const bin = (await loadLesson('searching-sorting', 'binary-search'))!;
    expect(bin.example!.result).toContain(`position ${BINARY_DATA.a.indexOf(BINARY_DATA.target)}`);
    expect(bin.question.answer).toContain('12, then 5');
  });
  it('the practice answers are right', async () => {
    const bub = (await loadLesson('searching-sorting', 'bubble-sort'))!;
    expect(bub.question.answer).toContain('6 swaps');
    const sel = (await loadLesson('searching-sorting', 'selection-sort'))!;
    expect(sel.question.answer).toContain('[10, 13, 14, 37, 29]');
    const qk = (await loadLesson('searching-sorting', 'quick-sort'))!;
    expect(qk.question.answer).toContain('[10, 30, 40, 50, 70, 80, 90]');
  });
});

describe('lesson pages', () => {
  it('index lists every lesson', () => {
    render(<MemoryRouter><LessonsIndexPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Lessons' })).toBeInTheDocument();
    LESSONS.forEach((l) => expect(screen.getByRole('link', { name: new RegExp(l.title) })).toBeInTheDocument());
  });
  it('a lesson shows rules, example, steps, a hidden answer and the try-it button', async () => {
    render(<MemoryRouter initialEntries={['/learn/bubble-sort']}><Routes><Route path="/learn/:id" element={<LessonPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Solved, step by step' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bubble sort', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'The rules' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open the sorting visualizer/ })).toHaveAttribute('href', '/algorithms/sorting');
    expect(screen.getByRole('link', { name: /Next: Selection sort/ })).toHaveAttribute('href', '/learn/selection-sort');
    const answer = screen.getByText(/swaps\. A reversed list/);
    expect(answer).not.toBeVisible();
    await userEvent.click(screen.getByText('Show the answer'));
    await waitFor(() => expect(answer).toBeVisible());
  });
  it('an unknown lesson shows the not-found page', () => {
    render(<MemoryRouter initialEntries={['/learn/nope']}><Routes><Route path="/learn/:id" element={<LessonPage />} /></Routes></MemoryRouter>);
    expect(screen.getByText('That page is not here')).toBeInTheDocument();
  });
});
