import { expect, test, type Page } from '@playwright/test';

const answer = (page: Page) => page.getByRole('region', { name: 'Answer', exact: true });
const solution = (page: Page) => page.getByRole('article', { name: 'Solution' });

const PAGES: [string, string][] = [['calculus', 'Calculus'], ['multivariable', 'Multivariable calculus'], ['linear-algebra', 'Linear algebra']];
for (const [path, title] of PAGES) {
  test(`${title}: a worked solution with typeset equations, no code and no playback bar`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/algorithms/${path}`);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    for (const h of ['Given', 'Required', 'Solution']) await expect(solution(page).getByRole('heading', { name: h, exact: true })).toBeVisible();
    await expect(solution(page).locator('.katex').first()).toBeVisible();
    await expect(page.getByTestId('equation').first()).toBeVisible();
    await expect(answer(page)).toBeVisible();
    await expect(page.getByLabel('C++ code')).toHaveCount(0);
    await expect(page.getByLabel('Jump to step')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('calculus: a figure appears for the integral, and a formula that is not allowed is refused', async ({ page }) => {
  await page.goto('/algorithms/calculus');
  await page.getByRole('button', { name: 'Integral', exact: false }).first().click();
  await expect(page.getByTestId('figure').first()).toBeVisible();
  await page.getByLabel('f(x)', { exact: true }).fill('import("fs")');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('multivariable: the surface figure shows points, and Lagrange draws the constraint curve', async ({ page }) => {
  await page.goto('/algorithms/multivariable');
  await expect(page.getByTestId('figure').first()).toBeVisible();
  await expect(page.getByTestId('ctr-point').first()).toBeVisible();
  await page.getByRole('button', { name: 'Lagrange multipliers', exact: false }).first().click();
  await page.getByRole('button', { name: 'Circle: max xy', exact: true }).click();
  await expect(page.getByTestId('constraint')).toBeVisible();
  await expect(answer(page)).toContainText('0.5');
});

test('linear algebra: the 2×2 stretch figure shows the image of the unit square', async ({ page }) => {
  await page.goto('/algorithms/linear-algebra');
  await page.getByRole('button', { name: 'Eigenvalues', exact: false }).first().click();
  await page.getByRole('button', { name: 'Stretch', exact: true }).click();
  await expect(page.getByTestId('polygon')).toHaveCount(2);
  await expect(page.getByTestId('vector').first()).toBeVisible();
});

test('mathematics pages fit a phone and the paper stays readable in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const [path] of PAGES) {
    await page.goto(`/algorithms/${path}`);
    await expect(solution(page)).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(1);
    const c = await solution(page).evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.color]; });
    expect(c[0]).toBe('rgb(255, 255, 255)');
    expect(c[1]).not.toBe('rgb(255, 255, 255)');
  }
});

test('probability: the 100,000-person tree solves the medical-test Bayes problem by counting', async ({ page }) => {
  await page.goto('/algorithms/probability');
  await page.getByRole('button', { name: 'Bayes tree', exact: true }).click();
  await expect(answer(page)).toContainText('950 ÷ 5,900 = 0.161');
  await page.getByLabel('Jump to step').focus(); await page.getByLabel('Jump to step').press('End');
  await expect(page.getByTestId('node').first()).toBeVisible();
  await page.getByLabel('Find').fill('Nonsense');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('phone: wide equations shrink to fit the screen instead of needing sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [path, btn] of [['linear-algebra', 'Inverse 2×2'], ['linear-algebra', 'Stretch'], ['calculus', 'Slope of sin'], ['multivariable', 'Circle: max xy']]) {
    await page.goto(`/algorithms/${path}`);
    await page.getByRole('button', { name: btn, exact: true }).click();
    await expect(solution(page)).toBeVisible();
    const wide = await page.evaluate(() => [...document.querySelectorAll('[data-testid=equation] > div')].filter((d) => d.scrollWidth - d.clientWidth > 1).length);
    expect(wide, `${path} ${btn}`).toBe(0);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
  }
});
