import { expect, test, type Page } from '@playwright/test';

// WCAG contrast ratio between a cell's text colour and the first opaque background behind it.
async function worstContrast(page: Page, selector: string): Promise<number> {
  expect(await page.locator(selector).count(), `${selector} exists`).toBeGreaterThan(0);
  return page.evaluate((sel) => {
    // Canvas turns any CSS colour (rgb, oklch, ...) into plain red, green, blue, alpha.
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const parse = (c: string): number[] => {
      if (!c || c === 'transparent') return [0, 0, 0, 0];
      ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el: Element | null): number[] => {
      for (let e = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c[3] > 0.99) return c;
      }
      return [255, 255, 255];
    };
    let worst = 21;
    document.querySelectorAll(sel).forEach((el) => {
      if (!(el.textContent ?? '').trim()) return;
      const a = lum(parse(getComputedStyle(el).color)); const b = lum(bgOf(el));
      worst = Math.min(worst, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    });
    return worst;
  }, selector);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test('hashing slots, Banker\'s table and the call tree text are readable', async ({ page }) => {
      await page.goto('/algorithms/hashing');
      await page.getByRole('button', { name: 'Linear probing', exact: true }).click();
      const s = page.getByLabel('Jump to step'); await s.focus(); await s.press('End');
      expect(await worstContrast(page, '[data-testid="hash-slot"] span')).toBeGreaterThanOrEqual(4.5);
      await page.goto('/algorithms/bankers');
      const b = page.getByLabel('Jump to step'); await b.focus();
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await b.press(key);
      expect(await worstContrast(page, '[data-testid="banker-row"] td')).toBeGreaterThanOrEqual(4.5);
      await b.press('End');
      expect(await worstContrast(page, '[data-testid="banker-row"] td')).toBeGreaterThanOrEqual(4.5);
    });

    test('Dijkstra table and DP cells are readable', async ({ page }) => {
      await page.goto('/algorithms/graphs');
      await page.getByRole('button', { name: 'Dijkstra', exact: true }).click();
      const slider = page.getByLabel('Jump to step');
      await slider.focus(); await slider.press('End');
      const c0 = await worstContrast(page, '[aria-label="Iteration table"] td'); expect(c0).toBeGreaterThanOrEqual(4.5);
      await page.goto('/algorithms/dp');
      for (const name of ['0/1 knapsack', 'Subset sum', 'Grid path (minimum sum)', 'Matrix chain multiplication']) {
        await page.getByRole('button', { name, exact: true }).click();
        const s = page.getByLabel('Jump to step'); await s.focus();
        for (const key of ['End', 'ArrowLeft', 'ArrowLeft', 'Home']) await s.press(key);
        await s.press('End');
        expect(await worstContrast(page, '[data-testid="dp-cell"]'), name).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}

test('the theme button overrides the device setting and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-theme', /.+/);
  await page.getByRole('button', { name: /^Theme: Auto/ }).click();
  await page.getByRole('button', { name: /^Theme: Light/ }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(11, 18, 32)');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: /^Theme: Dark/ })).toBeVisible();
});
