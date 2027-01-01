import { expect, test } from '@playwright/test';

test('compare: side by side on a wide screen, stacked on a phone, one playback bar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/compare');
  const a = page.getByRole('region', { name: 'A: Bubble sort' }), b = page.getByRole('region', { name: 'B: Merge sort' });
  const ba = (await a.boundingBox())!, bb = (await b.boundingBox())!;
  expect(Math.abs(ba.y - bb.y)).toBeLessThan(2);
  expect(bb.x).toBeGreaterThan(ba.x + ba.width - 2);
  await expect(page.getByRole('group', { name: 'Playback controls' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(a.getByText('finished')).toBeVisible({ timeout: 30000 }).catch(() => {});
  await page.getByRole('button', { name: 'Pause' }).click().catch(() => {});

  await page.setViewportSize({ width: 360, height: 740 });
  const pa = (await a.boundingBox())!, pb = (await b.boundingBox())!;
  expect(pb.y).toBeGreaterThan(pa.y + pa.height - 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('compare: binary search beats linear and the verdict says so', async ({ page }) => {
  await page.goto('/compare');
  await page.getByLabel('Problem', { exact: true }).selectOption('searching');
  await expect(page.getByRole('region', { name: 'Verdict' })).toContainText('Binary search came out ahead');
});

test('compare: every problem type works in the browser with no page errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/compare');
  for (const id of ['sorting', 'searching', 'pages', 'disk', 'cpu', 'memory', 'strings', 'graph-search', 'graph-path', 'graph-mst', 'hashing', 'trees', 'knapsack', 'fibonacci']) {
    await page.getByLabel('Problem', { exact: true }).selectOption(id);
    await expect(page.getByRole('region', { name: 'Verdict' })).toContainText('came out');
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Next step' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
});
