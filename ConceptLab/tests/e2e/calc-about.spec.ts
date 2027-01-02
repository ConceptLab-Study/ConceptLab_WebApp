import { expect, test } from '@playwright/test';

test('calculator tab bar has no scrollbar of its own, in both themes and on a phone', async ({ page }) => {
  for (const [w, scheme] of [[1280, 'dark'], [360, 'light']] as const) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/calculator');
    const tabs = page.getByRole('tablist', { name: 'Calculator tools' });
    await expect(tabs).toBeVisible();
    // No vertical scrollbar is drawn: it would take width away from the bar.
    expect(await tabs.evaluate((el: Element) => getComputedStyle(el).overflowY === 'hidden' && (el as HTMLElement).offsetWidth - el.clientWidth === 0)).toBe(true);
  }
});

test('the ×10ⁿ key types E after a number and the result is right', async ({ page }) => {
  await page.goto('/calculator');
  for (const k of ['2', '×10ⁿ (times ten to the power)', '3', 'Calculate']) await page.getByRole('button', { name: k, exact: true }).click();
  await expect(page.getByLabel('Expression')).toHaveValue('2E3');
  await expect(page.getByText('2000').first()).toBeVisible();
});

test('About: the Email link points to Gmail compose in a new tab', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: 'Email' })).toHaveCount(2); // one per creator
  const link = page.getByRole('link', { name: 'Email' }).first();
  await expect(link).toHaveAttribute('href', /mail\.google\.com\/mail\/\?view=cm/);
  await expect(link).toHaveAttribute('target', '_blank');
});

test('calculus limits accept inf and show an answer with the infinity sign', async ({ page }) => {
  await page.goto('/algorithms/calculus');
  await page.getByRole('button', { name: 'Limit at ∞' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.katex').filter({ hasText: '∞' }).first()).toBeVisible();
  await page.getByLabel(/Point x/).fill('-inf');
  await expect(page.locator('.katex').filter({ hasText: '∞' }).first()).toBeVisible();
});
