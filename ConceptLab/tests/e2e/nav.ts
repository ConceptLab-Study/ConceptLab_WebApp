import type { Page } from '@playwright/test';

/** Opens the subject menu, by button on a wide screen or hamburger on a narrow one, and steps to a subject. */
export async function openSubject(page: Page, area: string, subject: string) {
  const burger = page.getByRole('button', { name: 'Open menu' });
  if (await burger.count()) {
    await burger.click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    // the menu opens on the page being read, so only open what is still closed
    for (const name of [area, subject]) {
      const button = drawer.getByRole('button', { name, exact: true });
      if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
    }
    return drawer;
  }
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Subjects' }).click();
  await nav.getByRole('group', { name: 'Areas' }).getByRole('button', { name: area, exact: true }).click();
  await nav.getByRole('group', { name: 'Subjects in this area' }).getByRole('button', { name: subject, exact: true }).click();
  return nav;
}
