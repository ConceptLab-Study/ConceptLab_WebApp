import { expect, test } from '@playwright/test';
import { openSubject } from './nav';

// The floating calculator is on every page, so labels are matched by exact role and name.
const sideways = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });

test('sorts with every algorithm and ends on the Sorted step', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  for (const name of ['Bubble sort', 'Selection sort', 'Insertion sort', 'Merge sort', 'Quick sort', 'Heap sort']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(answer(page)).toContainText('Sorted: 1, 2, 3, 4, 5, 7, 8, 9');
    const slider = page.getByLabel('Jump to step');
    await slider.focus();
    await slider.press('End');
    await expect(page.getByTestId('action')).toHaveText('Sorted');
    await expect(page.getByLabel('Bars', { exact: true }).getByRole('listitem').first()).toHaveAttribute('aria-label', 'Bar 0: 1');
  }
});

test('plays a sort to the end by itself at the fastest speed', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await page.getByRole('button', { name: 'Insertion sort', exact: true }).click();
  await page.getByLabel('Playback speed').selectOption({ label: '4×' });
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('action')).toHaveText('Sorted', { timeout: 30000 });
});

test('works on a phone-sized screen without sideways page scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/sorting');
  await expect(page.getByRole('heading', { name: 'Sorting', exact: true })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(1);
  for (const name of ['Merge sort', 'Heap sort']) {
    await page.getByRole('button', { name, exact: true }).click();
    expect(await sideways(page)).toBeLessThanOrEqual(1);
  }
});

test('a 30 item list scrolls inside its own box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/sorting');
  await page.getByLabel('List to sort').fill(Array.from({ length: 30 }, (_, i) => (i * 17) % 31).join(', '));
  await expect(answer(page)).toContainText('Sorted: 0');
  expect(await sideways(page)).toBeLessThanOrEqual(1);
});

test('algorithm buttons and nav links are not clipped on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/algorithms/sorting');
  for (const name of ['Bubble sort', 'Heap sort']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(376);
    expect(box!.height).toBeGreaterThanOrEqual(40);
  }
  const drawer = await openSubject(page, 'Programming and algorithms', 'Searching and sorting');
  const sortingLink = await drawer.getByRole('link', { name: 'Sorting', exact: true }).boundingBox();
  expect(sortingLink!.height).toBeGreaterThanOrEqual(40);
});

test('the code is fully visible on desktop and the bars are drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/algorithms/sorting');
  await page.getByRole('button', { name: 'Quick sort', exact: true }).click();
  const code = page.getByLabel('C++ code');
  const clipped = await code.evaluate((el) => {
    const list = el.querySelector('ol')!;
    return list.scrollWidth - list.clientWidth;
  });
  expect(clipped).toBeLessThanOrEqual(0);
  const heights = await page.locator('[data-testid="bar"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(heights.length).toBe(8);
  expect(Math.max(...heights)).toBeGreaterThan(Math.min(...heights));
});

test('four more sorts: counting shows its counts, radix its digit passes, bucket its buckets, shell its gaps', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await page.getByRole('button', { name: 'Small whole numbers' }).click();
  for (const [name, aux, answer] of [['Counting sort', /count/, '2, 24, 45, 66, 75, 90, 170, 802'], ['Radix sort', /count of each digit/, '2, 24, 45, 66, 75, 90, 170, 802'], ['Bucket sort', /buckets/, '2, 24, 45, 66, 75, 90, 170, 802'], ['Shell sort', null, '2, 24, 45, 66, 75, 90, 170, 802']] as const) {
    await page.getByRole('button', { name, exact: true }).click();
    if (name === 'Counting sort') {
      await expect(page.getByRole('alert')).toContainText('apart');
      await page.getByLabel('List to sort').fill('170, 45, 75, 90, 82, 24, 2, 66');
    } else await page.getByLabel('List to sort').fill('170, 45, 75, 90, 802, 24, 2, 66');
    await expect(page.getByRole('region', { name: 'Answer' })).toContainText(name === 'Counting sort' ? '2, 24, 45, 66, 75, 82, 90, 170' : answer);
    if (aux) { await page.getByRole('button', { name: 'Next' }).first().click(); await page.getByRole('button', { name: 'Next' }).first().click(); await page.getByRole('button', { name: 'Next' }).first().click(); await expect(page.getByRole('group', { name: aux })).toBeVisible(); }
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Radix sort', exact: true }).click();
  await page.getByLabel('Jump to step').fill('20');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('counting sort says plainly when the list does not suit it, and stability is reported', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await page.getByRole('button', { name: 'Counting sort', exact: true }).click();
  await page.getByLabel('List to sort').fill('2.5, 1');
  await expect(page.getByRole('alert')).toContainText('whole numbers');
  await page.getByLabel('List to sort').fill('3, 1, 3, 2');
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('Stable on this list');
  await page.getByRole('button', { name: 'Selection sort', exact: true }).click();
  await page.getByLabel('List to sort').fill('3, 3, 1');
  await expect(page.getByRole('region', { name: 'Answer' })).toContainText('Not stable on this list');
});

test('quick sort pivot rule: median of three on a sorted list needs fewer comparisons than the last item', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await page.getByRole('button', { name: 'Quick sort', exact: true }).click();
  await page.getByRole('button', { name: 'Already sorted' }).click();
  const text = async () => (await page.getByRole('region', { name: 'Complexity' }).textContent()) ?? '';
  const n1 = Number((await text()).match(/made (\d+) comparisons/)![1]);
  await page.getByLabel('Pivot rule').selectOption('median3');
  const n2 = Number((await text()).match(/made (\d+) comparisons/)![1]);
  expect(n2).toBeLessThan(n1);
});

test('more ways to search: picks a method, shows a result and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/search-methods');
  await expect(page.getByRole('heading', { name: 'More ways to search' })).toBeVisible();
  await expect(answer(page)).toContainText('45 found at index 7');
  await page.getByRole('button', { name: 'Search on the answer', exact: true }).click();
  await expect(answer(page)).toContainText('Smallest capacity: 15');
  await page.getByRole('button', { name: 'Rotated sorted list', exact: true }).click();
  await page.getByRole('button', { name: 'Not in the list', exact: true }).click();
  await expect(answer(page)).toContainText('5 is not in the list');
  await page.getByLabel('Rotated sorted list (all different)').fill('3, 1, 2, 0');
  await expect(page.getByRole('alert')).toContainText('turned around once');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more string tools: picks a tool, shows a result and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/string-methods');
  await expect(page.getByRole('heading', { name: 'More string tools' })).toBeVisible();
  await expect(answer(page)).toContainText('index 0, 7');
  await page.getByRole('button', { name: 'Aho-Corasick', exact: true }).click();
  await expect(answer(page)).toContainText('she at 1');
  await page.getByRole('button', { name: 'Manacher (palindrome)', exact: true }).click();
  await expect(answer(page)).toContainText('"bab"');
  await page.getByRole('button', { name: 'Trie', exact: true }).click();
  const slider = page.getByLabel('Jump to step');
  await slider.focus();
  await slider.press('End');
  await expect(page.getByRole('table', { name: 'Trie nodes' })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more basics: picks a tool, shows a result and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/more-basics');
  await expect(page.getByRole('heading', { name: 'More basics' })).toBeVisible();
  await page.getByRole('button', { name: 'Circular queue', exact: true }).click();
  await expect(answer(page)).toContainText('Final queue: 3, 4, 5');
  await page.getByRole('button', { name: 'Priority queue (min-heap)', exact: true }).click();
  await expect(answer(page)).toContainText('Smallest');
  await page.getByRole('button', { name: 'Monotonic stack', exact: true }).click();
  await expect(answer(page)).toContainText('Next greater: 7, 8, 5, 6, 6, 8, -1');
  await page.getByRole('button', { name: 'Fast doubling Fibonacci', exact: true }).click();
  await expect(answer(page)).toContainText('F(10) = 55');
  await page.getByLabel('n', { exact: true }).fill('91');
  await expect(page.getByRole('alert')).toContainText('at most 90');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more linked lists: picks a topic, shows a result and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/list-methods');
  await expect(page.getByRole('heading', { name: 'More linked lists' })).toBeVisible();
  await expect(answer(page)).toContainText('Removed 4. List: 1, 2, 3, 5');
  await page.getByRole('button', { name: 'Palindrome check', exact: true }).click();
  await expect(answer(page)).toContainText('Palindrome');
  await page.getByRole('button', { name: 'Doubly linked list', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Pointers' })).toBeVisible();
  await page.getByRole('button', { name: 'Circular linked list', exact: true }).click();
  await expect(answer(page)).toContainText('List from the head');
  await page.getByRole('button', { name: 'LRU cache', exact: true }).click();
  await expect(answer(page)).toContainText('Cache (newest first)');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more trees: picks a method, shows a result and fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/tree-methods');
  await expect(page.getByRole('heading', { name: 'More trees' })).toBeVisible();
  await expect(answer(page)).toContainText('height 7 → 3');
  await page.getByRole('button', { name: 'AVL delete', exact: true }).click();
  await expect(answer(page)).toContainText('Deleted 8');
  await page.getByRole('button', { name: 'Segment tree', exact: true }).click();
  await expect(answer(page)).toContainText('Results: 21, 23');
  await page.getByRole('button', { name: 'Fenwick tree', exact: true }).click();
  await expect(answer(page)).toContainText('15, 31');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('discrete maths pages: pick a method, see a result and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/number-theory');
  await expect(page.getByRole('heading', { name: 'Number theory' })).toBeVisible();
  await expect(answer(page)).toContainText('gcd(48, 18) = 6');
  await page.getByRole('button', { name: 'Sieve of Eratosthenes', exact: true }).click();
  await page.getByRole('button', { name: 'Up to 60', exact: true }).click();
  await expect(answer(page)).toContainText('17 primes up to 60');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/algorithms/logic-sets');
  await page.getByRole('button', { name: 'Relation properties', exact: true }).click();
  await expect(answer(page)).toContainText('equivalence relation');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/algorithms/counting');
  await page.getByRole('button', { name: 'Permutations in order', exact: true }).click();
  await page.getByRole('button', { name: 'Four items', exact: true }).click();
  await expect(answer(page)).toContainText('24 permutations');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('digital logic pages: pick a method, see a result and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/number-systems');
  await expect(page.getByRole('heading', { name: 'Number systems and codes' })).toBeVisible();
  await expect(answer(page)).toContainText('1101 in base 2 = 13 in base 10');
  await page.getByRole('button', { name: 'Hamming (7,4) code', exact: true }).click();
  await expect(answer(page)).toContainText('data 1011 was recovered');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/algorithms/boolean-minimisation');
  await page.getByRole('button', { name: 'Karnaugh map', exact: true }).click();
  await expect(answer(page)).toContainText('F =');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Quine–McCluskey', exact: true }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/algorithms/sequential-logic');
  await page.getByRole('button', { name: 'Sequence detector (state machine)', exact: true }).click();
  await expect(answer(page)).toContainText('matches of 101');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('theory of automata pages: pick a method, see a result and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/finite-automata');
  await expect(page.getByRole('heading', { name: 'Finite automata' })).toBeVisible();
  await expect(answer(page)).not.toBeEmpty();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'NFA to DFA (subset construction)', exact: true }).click();
  await expect(answer(page)).toContainText('{');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'DFA minimisation', exact: true }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto('/algorithms/grammars-turing');
  await page.getByRole('button', { name: 'Turing machine', exact: true }).click();
  await expect(answer(page)).toContainText('1100');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Grammar parsing (CYK)', exact: true }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Pushdown automaton (stack)', exact: true }).click();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('tree problems page: colours, B-tree table, search-tree check, fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/tree-problems');
  await expect(page.getByRole('heading', { name: 'Red-black trees, B-trees and tree problems' })).toBeVisible();
  await expect(answer(page)).toContainText('Red-black tree');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'B-tree insert', exact: true }).click();
  await expect(answer(page)).toContainText('B-tree (t = 2)');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Is it a search tree?', exact: true }).click();
  await page.getByRole('button', { name: 'Wrong side of the root', exact: true }).click();
  await expect(answer(page)).toContainText('Not a search tree: 6');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Morris traversal', exact: true }).click();
  await expect(answer(page)).toContainText('In-order (Morris): 1, 2, 3, 4, 5, 6, 7');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more graph algorithms page: pick a topic, see a result and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/graph-methods');
  await expect(page.getByRole('heading', { name: 'More graph algorithms' })).toBeVisible();
  await expect(answer(page)).toContainText('All-pairs distances done');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Bridges and cut vertices', exact: true }).click();
  await expect(answer(page)).toContainText('Bridges: C–D');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Maximum flow (Edmonds-Karp)', exact: true }).click();
  await expect(answer(page)).toContainText('Maximum flow from S to T is 15');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'A* search on a grid', exact: true }).click();
  await expect(answer(page)).toContainText('Shortest route');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Strongly connected components', exact: true }).click();
  await expect(answer(page)).toContainText('2 strongly connected components');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more dynamic programming page: pick a topic, see a result and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/dp-more');
  await expect(page.getByRole('heading', { name: 'More dynamic programming' })).toBeVisible();
  await expect(answer(page)).toContainText('10 ways to make 10');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Longest palindromic subsequence', exact: true }).click();
  await expect(answer(page)).toContainText('bbbb');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Equal-sum partition', exact: true }).click();
  await expect(answer(page)).toContainText('Yes');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Maximum subarray (Kadane)', exact: true }).click();
  await expect(answer(page)).toContainText('Maximum subarray sum 6');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more operating systems page: pick topics, see results and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/os-more');
  await expect(page.getByRole('heading', { name: 'More operating systems' })).toBeVisible();
  await expect(answer(page)).toContainText('Clock');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Buddy system', exact: true }).click();
  await expect(answer(page)).toContainText('allocated');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Multilevel feedback queue', exact: true }).click();
  await expect(answer(page)).toContainText('average turnaround');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Round Robin with context-switch time', exact: true }).click();
  await expect(answer(page)).toContainText('utilisation');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('AI and machine learning page: pick topics, see results and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/ml-basics');
  await expect(page.getByRole('heading', { name: 'AI and machine learning basics' })).toBeVisible();
  await expect(answer(page)).toContainText('y = ');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'k-means clustering', exact: true }).click();
  await expect(answer(page)).toContainText('2 groups');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Decision tree: best split', exact: true }).click();
  await expect(answer(page)).toContainText('Best split');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Logistic regression', exact: true }).click();
  await expect(answer(page)).toContainText('right');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('neural network page: pick topics, see results and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/neural-networks');
  await expect(page.getByRole('heading', { name: 'Neural network basics' })).toBeVisible();
  await expect(answer(page)).toContainText('sigmoid output');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Backpropagation', exact: true }).click();
  await expect(answer(page)).toContainText('output');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Softmax and cross-entropy', exact: true }).click();
  await expect(answer(page)).toContainText('loss');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('geometry page: drawing appears, topics work and it fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/geometry');
  await expect(page.getByRole('heading', { name: 'Geometry basics' })).toBeVisible();
  await expect(answer(page)).toContainText('The segments intersect');
  await expect(page.getByRole('img', { name: /The two segments/ })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Convex hull', exact: true }).click();
  await expect(answer(page)).toContainText('Hull corners');
  await expect(page.getByRole('img', { name: /hull being built/ })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Polygon area (shoelace)', exact: true }).click();
  await expect(answer(page)).toContainText('Area 12');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('more geometry page: circles and sweep draw, and it fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/geometry-more');
  await expect(page.getByRole('heading', { name: 'More geometry' })).toBeVisible();
  await expect(answer(page)).toContainText('Closest pair');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Two circles', exact: true }).click();
  await expect(answer(page)).toContainText('crossing');
  await expect(page.getByRole('img', { name: /The two circles/ })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Line sweep: crossings of horizontal and vertical segments', exact: true }).click();
  await expect(answer(page)).toContainText('4 crossings');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('the steps of a topic can be saved as a text file', async ({ page }) => {
  await page.goto('/algorithms/dp-more');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the steps as a text file' }).click()]);
  expect(download.suggestedFilename()).toBe('ways-steps.txt');
});
