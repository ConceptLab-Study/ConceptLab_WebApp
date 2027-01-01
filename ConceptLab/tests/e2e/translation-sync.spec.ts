import { expect, test } from '@playwright/test';

const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const end = async (page: import('@playwright/test').Page) => { const s = page.getByLabel('Jump to step'); await s.focus(); await s.press('End'); };

test('paging, TLB and segmentation: translations, hits and faults', async ({ page }) => {
  await page.goto('/algorithms/address-translation');
  await expect(answer(page)).toContainText('4 of 4 translated, 0 page faults');
  await end(page);
  await expect(page.getByTestId('xlat-done')).toHaveCount(4);
  await page.getByRole('button', { name: 'Page fault', exact: true }).click();
  await expect(answer(page)).toContainText('1 of 3 translated, 2 page faults');
  await page.getByRole('button', { name: 'TLB hits', exact: true }).click();
  await expect(answer(page)).toContainText('TLB: 3 hits, 4 misses');
  await end(page);
  await expect(page.getByTestId('tlb-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Past the limit', exact: true }).click();
  await expect(answer(page)).toContainText('segmentation fault');
  await expect(page.getByRole('table', { name: 'Segment table' })).toBeVisible();
});

test('synchronization: buffer blocks the producer, philosophers deadlock, ordered forks do not', async ({ page }) => {
  await page.goto('/algorithms/synchronization');
  await expect(answer(page)).toContainText('No deadlock. Produced 3, consumed 1');
  await end(page);
  await expect(page.getByTestId('buffer-slot')).toHaveCount(3);
  await page.getByRole('button', { name: 'Deadlock', exact: true }).click();
  await expect(answer(page)).toContainText('Deadlock');
  await end(page);
  await expect(page.locator('[data-testid="sync-thread"][data-state="blocked"]')).toHaveCount(5);
  await page.getByRole('button', { name: 'Same schedule, ordered', exact: true }).click();
  await expect(answer(page)).toContainText('No deadlock');
});

test('the two new pages fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/algorithms/address-translation', '/algorithms/synchronization']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false);
  }
});

test('translation and synchronization boards are readable in both themes', async ({ page }) => {
  const worst = async () => page.evaluate(() => {
    const parse = (c: string) => { const k = document.createElement('canvas').getContext('2d')!; k.fillStyle = '#000'; k.fillStyle = c; k.fillRect(0, 0, 1, 1); const d = k.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    let min = 21;
    for (const el of Array.from(document.querySelectorAll('td, li[data-testid="sync-thread"], li[data-testid="buffer-slot"]'))) {
      if (!(el.textContent ?? '').trim()) continue;
      const cs = getComputedStyle(el);
      const a = lum(parse(cs.color)), b = lum(parse(cs.backgroundColor));
      min = Math.min(min, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    return min;
  });
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/algorithms/address-translation');
    await page.getByRole('button', { name: 'TLB hits', exact: true }).click();
    await end(page);
    expect(await worst(), `translation ${scheme}`).toBeGreaterThanOrEqual(4.5);
    await page.goto('/algorithms/synchronization');
    await page.getByRole('button', { name: 'Deadlock', exact: true }).click();
    await end(page);
    expect(await worst(), `sync ${scheme}`).toBeGreaterThanOrEqual(4.5);
  }
});
