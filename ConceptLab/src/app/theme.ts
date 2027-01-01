export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_KEY = 'conceptlab-theme';
export const THEME_ORDER: readonly ThemeChoice[] = ['system', 'light', 'dark'];

export function readTheme(): ThemeChoice {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Sets or clears data-theme on the html element. 'system' removes it so the browser setting decides. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
}

export function saveTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private window or blocked storage: the choice just lasts until the page is closed */
  }
}

export const nextTheme = (c: ThemeChoice): ThemeChoice => THEME_ORDER[(THEME_ORDER.indexOf(c) + 1) % THEME_ORDER.length];
