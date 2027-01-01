/** "Add to home screen" support. Chrome and Edge offer a real install prompt; iPhone Safari only has the Share menu. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

/** Called once at start-up so the browser's install event is not missed. */
export function initInstall() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; notify(); });
}

export function subscribeInstall(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
export const canPromptNatively = () => deferred !== null;

/** True when the site is already running as an installed app. */
export function isInstalled(): boolean {
  if (installed) return true;
  if (typeof window === 'undefined') return false;
  const standalone = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches;
  return standalone || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export type Platform = 'ios' | 'android' | 'desktop';
export function detectPlatform(ua = navigator.userAgent, maxTouch = navigator.maxTouchPoints ?? 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

/** iPhone browsers other than Safari cannot add to the home screen from a menu the same way. */
export const isIosNonSafari = (ua = navigator.userAgent) => /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const e = deferred;
  deferred = null;
  notify();
  await e.prompt();
  return (await e.userChoice).outcome;
}
