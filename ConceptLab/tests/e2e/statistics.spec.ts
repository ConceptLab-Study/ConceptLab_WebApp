import { expect, test, type Page } from '@playwright/test';

const answer = (page: Page) => page.getByRole('region', { name: 'Answer', exact: true });
const end = async (page: Page) => { const s = page.getByLabel('Jump to step'); await s.focus(); await s.press('End'); };

const PAGES: [string, string, RegExp][] = [
  ['probability', 'Probability', /\S/],
  ['distributions', 'Distributions', /\S/],
  ['estimation', 'Estimation', /95% confidence interval for the mean: \(49\.3867, 54\.6133\)/],
  ['hypothesis-testing', 'Hypothesis testing', /z = 1\.5, p-value = 0\.1336/],
  ['regression-anova', 'Regression and ANOVA', /ŷ = 0\.0357 \+ 1\.9976x/],
  ['advanced-statistics', 'Advanced statistics', /U = /],
  ['bayes-network', 'Bayesian network', /P\(Burglary = T \| JohnCalls = T, MaryCalls = T\) = 0\.2842/],
];

for (const [path, title, text] of PAGES) {
  test(`${title}: opens, plays to the end and shows a picture`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/algorithms/${path}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(answer(page)).toContainText(text);
    await end(page);
    await expect(page.getByTestId('stat-result').first()).toBeVisible();
    await expect(page.locator('svg[role="img"]').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('hypothesis testing: a chi-square example rejects, and bad input is explained', async ({ page }) => {
  await page.goto('/algorithms/hypothesis-testing');
  await page.getByRole('button', { name: 'Linked variables', exact: true }).click();
  await expect(answer(page)).toContainText('χ² = 4, df = 1, p-value = 0.0455: reject');
  await page.getByLabel('Significance level α').fill('0.9');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('Bayesian network: explaining away makes the causes dependent, a chain is blocked', async ({ page }) => {
  await page.goto('/algorithms/bayes-network');
  await page.getByRole('button', { name: 'Explaining away', exact: true }).click();
  await expect(answer(page)).toContainText('d-connected given Alarm');
  await end(page);
  expect(await page.getByTestId('node').count()).toBe(2); // Alarm is given, so it is removed
  await page.getByRole('button', { name: 'Chain blocked', exact: true }).click();
  await expect(answer(page)).toContainText('d-separated given Alarm');
});

test('Markov chain draws the state graph and finds the stationary distribution', async ({ page }) => {
  await page.goto('/algorithms/advanced-statistics');
  await page.getByRole('button', { name: 'Two states', exact: true }).click();
  await expect(answer(page)).toContainText('stationary distribution (0.5714, 0.4286)');
  await expect(page.getByTestId('node')).toHaveCount(2);
});

test('regression and ANOVA: the three teaching methods differ', async ({ page }) => {
  await page.goto('/algorithms/regression-anova');
  await page.getByRole('button', { name: 'Three teaching methods', exact: true }).click();
  await expect(answer(page)).toContainText('group means differ significantly');
  await page.getByRole('button', { name: 'No difference', exact: true }).click();
  await expect(answer(page)).toContainText('do not differ significantly');
});

test('every statistics page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const [path] of PAGES) {
    await page.goto(`/algorithms/${path}`);
    await end(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false);
  }
});

test('result and working tables are readable in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ['bayes-network', 'hypothesis-testing', 'regression-anova']) {
      await page.goto(`/algorithms/${path}`);
      await end(page);
      const min = await page.evaluate(() => {
        const parse = (c: string) => { const k = document.createElement('canvas').getContext('2d')!; k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const d = k.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3]]; };
        const bgOf = (el: Element | null): number[] => { while (el) { const c = parse(getComputedStyle(el).backgroundColor); if (c[3] > 0) return c; el = el.parentElement; } return [255, 255, 255, 255]; };
        const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        let m = 21;
        for (const el of Array.from(document.querySelectorAll('[aria-label="Results so far"] th, [aria-label="Results so far"] td, [aria-label="Working"] th, [aria-label="Working"] td'))) {
          const a = lum(parse(getComputedStyle(el).color)), b = lum(bgOf(el));
          m = Math.min(m, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
        }
        return m;
      });
      expect(min, `${scheme} ${path}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
