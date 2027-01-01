/** Saved pages. They live only in this browser (no account), so another device starts empty. */
const KEY = 'conceptlab-saved';
export const BOOKMARKS_EVENT = 'conceptlab:saved-changed';

export function readBookmarks(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, 100) : [];
  } catch {
    return [];
  }
}

function write(list: string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage can be blocked */ }
  window.dispatchEvent(new Event(BOOKMARKS_EVENT));
}

export function toggleBookmark(path: string): boolean {
  const list = readBookmarks();
  const has = list.includes(path);
  write(has ? list.filter((p) => p !== path) : [...list, path]);
  return !has;
}
