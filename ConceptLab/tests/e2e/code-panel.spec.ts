import { expect, test } from '@playwright/test';

// The C++ listing must never be cut off on a desktop screen, for every algorithm on every page.
const pages: { path: string; buttons: string[] }[] = [
  { path: '/algorithms/bracket-matching', buttons: [] },
  { path: '/algorithms/binary-search', buttons: [] },
  { path: '/algorithms/sorting', buttons: ['Bubble sort', 'Selection sort', 'Insertion sort', 'Merge sort', 'Quick sort', 'Heap sort'] },
  { path: '/algorithms/searching', buttons: ['Linear search', 'Two pointers', 'Sliding window'] },
  { path: '/algorithms/stacks-queues', buttons: ['Stack', 'Queue', 'Infix to postfix', 'Postfix evaluation'] },
  { path: '/algorithms/fibonacci', buttons: ['Plain recursion', 'Memoization', 'Table (bottom-up)'] },
  { path: '/algorithms/string-matching', buttons: ['KMP', 'Rabin-Karp'] },
  { path: '/algorithms/linked-lists', buttons: ['Insert', 'Delete', 'Reverse', 'Middle', 'Cycle detection', 'Merge sorted lists'] },
  { path: '/algorithms/trees', buttons: ['In-order', 'Pre-order', 'Post-order', 'Level order', 'BST search', 'BST insert', 'BST delete', 'AVL insert'] },
  { path: '/algorithms/graphs', buttons: ['BFS', 'DFS', 'Dijkstra', 'Bellman-Ford', 'Prim', 'Kruskal', 'Topological sort'] },
  { path: '/algorithms/cpu-scheduling', buttons: ['FCFS', 'SJF', 'SRTF', 'Priority', 'Round Robin'] },
  { path: '/algorithms/page-replacement', buttons: ['FIFO', 'LRU', 'Optimal'] },
  { path: '/algorithms/disk-scheduling', buttons: ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'] },
  { path: '/algorithms/memory-allocation', buttons: ['First Fit', 'Best Fit', 'Worst Fit'] },
];

for (const { path, buttons } of pages) {
  test(`C++ listing is fully visible on desktop: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    for (const name of buttons.length ? buttons : [null]) {
      if (name) await page.getByRole('button', { name, exact: true }).click();
      const code = page.getByLabel('C++ code');
      await expect(code).toBeVisible();
      const clipped = await code.evaluate((el) => {
        const list = el.querySelector('ol')!;
        return list.scrollWidth - list.clientWidth;
      });
      expect(clipped, `${path} ${name ?? ''} is clipped by ${clipped}px`).toBeLessThanOrEqual(0);
      await expect(code.getByRole('listitem').first()).toBeVisible();
    }
  });
}
