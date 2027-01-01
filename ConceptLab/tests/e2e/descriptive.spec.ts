import { expect, test } from '@playwright/test';

const answer = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Answer', exact: true });
const end = async (page: import('@playwright/test').Page) => { const s = page.getByLabel('Jump to step'); await s.focus(); await s.press('End'); };

test('descriptive statistics: centre, outliers on a box plot, and correlation', async ({ page }) => {
  await page.goto('/algorithms/descriptive-statistics');
  await expect(answer(page)).toContainText('Mean 80, median 85, mode 85');
  await end(page);
  await expect(page.getByTestId('stat-result')).toHaveCount(4);
  await page.getByRole('button', { name: 'With an outlier', exact: true }).click();
  await end(page);
  await expect(page.getByTestId('stat-outlier')).toHaveCount(1);
  await expect(answer(page)).toContainText('Q1 11, median 13, Q3 14.5, IQR 3.5');
  await page.getByRole('button', { name: 'Falling', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Scatter plot' })).toBeVisible();
  await expect(answer(page)).toContainText('Pearson r = -0.9');
});

test('the page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/algorithms/descriptive-statistics');
  await page.getByRole('button', { name: 'With an outlier', exact: true }).click();
  await end(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test('result and working tables are readable in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/algorithms/descriptive-statistics');
    await page.getByRole('button', { name: 'Spread', exact: true }).click();
    await end(page);
    const min = await page.evaluate(() => {
      const parse = (c: string) => { const k = document.createElement('canvas').getContext('2d')!; k.fillStyle = '#000'; k.fillStyle = c; k.fillRect(0, 0, 1, 1); const d = k.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
      const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      let m = 21;
      for (const el of Array.from(document.querySelectorAll('[aria-label="Results so far"] th, [aria-label="Results so far"] td, [aria-label="Working"] td'))) {
        const cs = getComputedStyle(el); const a = lum(parse(cs.color)), b = lum(parse(cs.backgroundColor));
        m = Math.min(m, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
      }
      return m;
    });
    expect(min, scheme).toBeGreaterThanOrEqual(4.5);
  }
});
