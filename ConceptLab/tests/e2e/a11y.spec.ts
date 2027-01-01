import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ALGORITHM_PAGES } from '../../src/app/modules';
import { LESSONS } from '../../src/modules/lessons/catalog';

/**
 * Automatic accessibility check (axe-core, WCAG 2.0/2.1 A and AA rules) on every page, in both themes.
 * It finds what a program can find (contrast, names of buttons, keyboard access to scrolling areas);
 * it does not replace trying the site with a screen reader.
 */
const paths = ['/', '/calculator', '/compare', '/learn', ...LESSONS.map((l) => `/learn/${l.id}`), ...ALGORITHM_PAGES.map((p) => p.path)];
test.describe.configure({ mode: 'serial' });
for (const scheme of ['light', 'dark'] as const) {
  test(`axe finds no WCAG A or AA problems, ${scheme} theme, all pages`, async ({ page }) => {
    test.setTimeout(280_000);
    await page.emulateMedia({ colorScheme: scheme });
    const problems: string[] = [];
    for (const path of paths) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of res.violations) problems.push(`${path}: ${v.id} (${v.nodes.length}) e.g. ${v.nodes[0].target.join(' ')}`);
    }
    expect(problems).toEqual([]);
  });
}
