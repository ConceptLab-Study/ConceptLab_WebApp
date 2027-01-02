import { expect, test } from '@playwright/test';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('function graphs: examples, trace, zoom, a bad formula, phone and dark mode', async ({ page }) => {
  await page.goto('/algorithms/function-graphs');
  await expect(page.getByRole('heading', { name: 'Function graphs' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Special points' })).toContainText('Meeting point');
  await page.getByRole('button', { name: 'Curve and its slope' }).click();
  await expect(page.getByRole('region', { name: 'Special points' })).toContainText('Peak');
  await page.getByLabel('Trace x').fill('500');
  await expect(page.getByRole('list', { name: 'Values at the trace' }).or(page.getByLabel('Values at the trace'))).toContainText('f1(x)');
  await page.getByLabel('Formula f4').fill('sin(');
  await expect(page.getByRole('alert')).toContainText('f4');
  await page.getByLabel('Formula f4').fill('abs(x)');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel('x from').fill('-2');
  await page.getByLabel('x from').blur();
  await expect(page.getByLabel('x from')).toHaveValue('-2');
  for (const w of [320, 390, 1100]) { await page.setViewportSize({ width: w, height: 800 }); expect(await noSideways(page), `width ${w}`).toBe(true); }
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByRole('img', { name: /Graph of/ })).toBeVisible();
});

test('put in order: solve Sum of a list, see the explanation, watch it run', async ({ page }) => {
  await page.goto('/algorithms/reorder');
  await page.getByRole('button', { name: 'Real lines', exact: true }).click();
  const want = ['int total = 0;', 'for (int i = 0; i < a.size(); i++) {', 'total += a[i];', '}', 'return total;'];
  await page.getByRole('button', { name: 'Check my order' }).click();
  await expect(page.getByRole('status')).toContainText(/lines are in the right place/);
  for (let pos = 0; pos < want.length; pos++) {
    for (let guard = 0; guard < 8; guard++) {
      const items = await page.getByRole('list', { name: 'Lines in your order' }).getByRole('listitem').allTextContents();
      const at = items.findIndex((t, k) => k >= pos && t.includes(want[pos]) && (want[pos] !== '}' || k >= pos));
      if (at <= pos) break;
      await page.getByRole('button', { name: `Move line ${at + 1} up` }).click();
    }
  }
  await page.getByRole('button', { name: 'Check my order' }).click();
  await expect(page.getByRole('status')).toContainText('Correct');
  const run = page.getByRole('region', { name: 'Watch your program run' });
  await run.getByRole('button', { name: 'Next' }).click();
  await expect(run.getByLabel('Variables')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible(); // the header has switched to its small form
  expect(await noSideways(page)).toBe(true);
});

test('put in order: decoys can be left out', async ({ page }) => {
  await page.goto('/algorithms/reorder');
  await page.getByRole('button', { name: 'Real lines and decoys' }).click();
  await page.getByRole('button', { name: /^Leave out line 1$/ }).click();
  await expect(page.getByRole('group', { name: 'Left out' })).toContainText('(1)');
  await page.getByRole('button', { name: 'Check my order' }).click();
  await expect(page.getByRole('group', { name: 'Left out' })).toContainText(/needed|Right to leave out/);
});

test('practice: answer questions to the end and get a score with review; phone fits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/algorithms/practice');
  for (let i = 0; i < 8; i++) {
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status')).toBeVisible();
    expect(await noSideways(page)).toBe(true);
    await page.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' }).click();
  }
  await expect(page.getByRole('heading', { name: /You scored \d out of 8/ })).toBeVisible();
  await page.getByRole('button', { name: 'What value will it have?' }).click();
  await page.getByLabel('Your answer').fill('x');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('Subjects menu: arrow keys move within a column, Escape closes and returns to the button', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Subjects' });
  await button.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const focused = () => page.evaluate(() => document.activeElement?.textContent);
  const first = await focused();
  expect(first).toBeTruthy();
  await page.keyboard.press('ArrowDown');
  expect(await focused()).not.toBe(first);
  await page.keyboard.press('ArrowUp');
  expect(await focused()).toBe(first);
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('playback: Home and End jump to the first and last step', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await expect(page.getByRole('heading', { level: 1, name: 'Sorting' })).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.getByLabel('Jump to step')).toHaveValue(/[1-9]\d*/);
  const last = await page.getByLabel('Jump to step').inputValue();
  expect(Number(last)).toBeGreaterThan(3);
  await page.keyboard.press('Home');
  await expect(page.getByLabel('Jump to step')).toHaveValue('0');
});
