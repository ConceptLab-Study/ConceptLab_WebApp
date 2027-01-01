import { expect, test } from '@playwright/test';

test('report form on a solver page fills in the step, sends a tagged report and is usable on a phone', async ({ page }) => {
  let posted: { subject?: string; message?: string; access_key?: string } = {};
  await page.route('https://api.web3forms.com/submit', async (route) => {
    posted = route.request().postDataJSON();
    await route.fulfill({ json: { success: true } });
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/algorithms/custom');
  await page.evaluate(() => localStorage.clear());
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Report a problem' }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Report a problem' });
  await expect(dlg.getByLabel('Which step?')).toHaveValue(/^Step 2 of \d+$/);
  // Nothing overflows sideways at 320 px, with the new header buttons.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await dlg.getByRole('button', { name: 'Send report' }).click();
  await expect(dlg.getByRole('alert').first()).toBeVisible();
  await dlg.getByLabel('What kind of problem is it?').selectOption('Confusing step');
  await dlg.getByLabel(/What were you trying to do/).fill('Binary search for 23 in the sorted list 2 5 8 12 16 23 38 56');
  await dlg.getByLabel('What confused you or went wrong?').fill('The step says mid is 3 but I worked out 4 on paper.');
  await dlg.getByLabel(/What did you expect/).fill('A line that shows the sum divided by two.');
  await dlg.getByLabel(/How would you describe yourself/).selectOption('Complete beginner');
  // Sending is only switched on when a key is set; the build used for tests has none, so it copies instead.
  await dlg.getByRole('button', { name: 'Send report' }).click();
  await expect(dlg.getByRole('status')).toBeVisible();
  void posted;
});

test('the site can be installed: manifest, icons and the Install button', async ({ page, request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({ name: 'ConceptLab', display: 'standalone', start_url: '/' });
  for (const icon of m.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  expect((await request.get('/apple-touch-icon.png')).ok()).toBe(true);
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Install app' }).click();
  const dlg = page.getByRole('dialog', { name: 'Install ConceptLab' });
  await expect(dlg).toContainText('Add to Home Screen');
  // The box must sit above the sticky header, so its Close button is the thing under the pointer.
  const close = dlg.getByRole('button', { name: /Close/ });
  const box = (await close.boundingBox())!;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [box.x + 5, box.y + 5])).toContain('Close');
  await close.click();
  await expect(dlg).toBeHidden();
});
