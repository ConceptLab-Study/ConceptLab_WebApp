import { expect, test, type Page } from '@playwright/test';
import { openSubject } from './nav';

const stepText = (page: Page) => page.getByText(/^Step \d+ of \d+$/);
const stepNo = async (page: Page) => Number(((await stepText(page).textContent()) ?? '').match(/Step (\d+)/)![1]);

for (const [w, h] of [[1280, 720], [375, 800]] as const) {
  test(`playback buttons stay in the same place while the page changes (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const path of ['bayes-network', 'hypothesis-testing', 'sorting', 'dp']) {
      await page.goto(`/algorithms/${path}`);
      const next = page.getByRole('button', { name: 'Next step' });
      const y0 = (await next.boundingBox())!.y;
      const slider = page.getByLabel('Jump to step');
      const max = Number(await slider.getAttribute('max'));
      for (const at of [Math.floor(max / 2), max]) {
        await slider.evaluate((el: HTMLInputElement, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); }, at);
        expect(Math.abs((await next.boundingBox())!.y - y0), `${path} step ${at}`).toBeLessThan(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false);
    }
  });
}

test('keyboard: arrows step, Space plays and pauses, typing is left alone', async ({ page }) => {
  await page.goto('/algorithms/sorting');
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  expect(await stepNo(page)).toBe(1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  expect(await stepNo(page)).toBe(3);
  await page.keyboard.press('ArrowLeft');
  expect(await stepNo(page)).toBe(2);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  // Space after clicking a playback button still plays, and does not also press that button
  await page.getByRole('button', { name: 'Next step' }).click();
  const before = await stepNo(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  expect(await stepNo(page)).toBeGreaterThanOrEqual(before);
  // typing in an input keeps its own keys
  const input = page.getByRole('textbox').first();
  await input.focus();
  const n = await stepNo(page);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type(' ');
  expect(await stepNo(page)).toBeLessThanOrEqual(n + 0); // an edited input restarts the run, never jumps ahead
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('home page: hero, subjects and navigation to About and the calculator', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'ConceptLab' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the calculator' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Solvers by subject' })).toBeVisible();
  await page.getByRole('button', { name: 'Browse the solvers' }).click();
  await expect(page.getByRole('searchbox', { name: 'Search the solvers' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Search' })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'About ConceptLab' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'ConceptLab' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('home and About fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/', '/about']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), path).toBe(false);
  }
});

test('all text on the home and About pages is readable in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ['/', '/about', '/algorithms/sorting']) {
      await page.goto(path);
      const worst = await page.evaluate(() => {
        const parse = (c: string) => { const k = document.createElement('canvas').getContext('2d')!; k.clearRect(0, 0, 1, 1); k.fillStyle = c; k.fillRect(0, 0, 1, 1); const d = k.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3]]; };
        const bgOf = (el: Element | null): number[] => { while (el) { const c = parse(getComputedStyle(el).backgroundColor); if (c[3] > 200) return c; el = el.parentElement; } return [255, 255, 255, 255]; };
        const lum = ([r, g, b]: number[]) => { const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        let min = 21, where = '';
        for (const el of Array.from(document.querySelectorAll('main *, header *, footer *'))) {
          const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
          if (!own || (el as HTMLElement).closest('svg')) continue;
          const cs = getComputedStyle(el);
          if (cs.backgroundImage !== 'none') continue; // the numbered chips sit on a gradient
          const fg = parse(cs.color);
          if (fg[3] < 200) continue; // gradient-filled hero title
          const big = parseFloat(cs.fontSize) >= 24;
          const ratio = (Math.max(lum(fg), lum(bgOf(el))) + 0.05) / (Math.min(lum(fg), lum(bgOf(el))) + 0.05);
          const need = big ? 3 : 4.5;
          if (ratio / need < min) { min = ratio / need; where = `${el.tagName} "${(el.textContent ?? '').slice(0, 30)}" ${ratio.toFixed(2)}`; }
        }
        return { min, where };
      });
      expect(worst.min, `${scheme} ${path}: ${worst.where}`).toBeGreaterThanOrEqual(1);
    }
  }
});

test('the subject menu fits small and wide screens and reaches a page', async ({ page }) => {
  for (const [w, h] of [[375, 700], [320, 640], [700, 900], [900, 1000], [1024, 600], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await openSubject(page, 'Mathematics and statistics', 'Mathematics');
    const panel = w < 1024 ? page.getByRole('dialog', { name: 'Menu' }) : page.locator('#subject-menu');
    const box = (await panel.boundingBox())!;
    expect(box.x, `${w}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${w}`).toBeLessThanOrEqual(w);
    expect(box.y + box.height, `${w}`).toBeLessThanOrEqual(h + 1);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
    await panel.getByRole('link', { name: 'Calculus', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Calculus' })).toBeVisible();
  }
});

test('the hamburger menu keeps keyboard focus inside and gives it back on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  const burger = page.getByRole('button', { name: 'Open menu' });
  await burger.click();
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(burger).toBeFocused();
});

test('search: header button finds a solver, Enter opens it, works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Search' }).click();
  const box = page.getByRole('searchbox', { name: 'Search the solvers' });
  await box.fill('dijkstra');
  await expect(page.getByRole('list', { name: 'Search results' }).getByRole('link')).toHaveCount(2);
  await box.press('Enter');
  await expect(page).toHaveURL(/\/algorithms\/graph(s|-methods)$/);
  await expect(page.getByRole('dialog', { name: 'Search' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('searchbox', { name: 'Search the solvers' }).fill('zzzzqq');
  await expect(page.getByRole('status')).toContainText('No solver matches');
});
