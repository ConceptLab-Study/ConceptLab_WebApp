import { expect, test } from '@playwright/test';

test('calculates 7×6 on the calculator page', async ({ page }) => {
  await page.goto('/calculator');
  await page.getByLabel('Expression').fill('7*6');
  await page.getByLabel('Expression').press('Enter');
  await expect(page.getByText('42', { exact: true }).first()).toBeVisible();
});

test('floating calculator opens from the home page and closes with Escape', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open calculator' }).click();
  const dialog = page.getByRole('dialog', { name: 'Calculator' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('works on a phone-sized screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open calculator' }).click();
  await expect(page.getByRole('dialog', { name: 'Calculator' })).toBeVisible();
});

test('bit buttons are big enough to tap on a phone and the programmer tab does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/calculator');
  await page.getByRole('tab', { name: 'Programmer' }).click();
  const bit = await page.getByRole('button', { name: 'Bit 0', exact: true }).first().boundingBox();
  expect(bit!.width).toBeGreaterThanOrEqual(30);
  expect(bit!.height).toBeGreaterThanOrEqual(30);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('complex and equation tabs work and fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/calculator');
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.getByRole('tab', { name: 'Complex', exact: true }).click();
  await expect(page.getByText('11 - 2i')).toBeVisible();
  expect(await sideways()).toBeLessThanOrEqual(1);
  await page.getByRole('tab', { name: 'Equations', exact: true }).click();
  await expect(page.getByText('x₂ = 2')).toBeVisible();
  await page.getByLabel('Kind of equation').selectOption('numeric');
  await expect(page.getByText('x = 2.09455148154')).toBeVisible();
  expect(await sideways()).toBeLessThanOrEqual(1);
});
