import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { detectPlatform, isIosNonSafari } from '../install';

afterEach(() => vi.unstubAllGlobals());

describe('install', () => {
  it('detects the device', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5)).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe('desktop');
    expect(isIosNonSafari('Mozilla/5.0 (iPhone) CriOS/120')).toBe(true);
  });
  it('shows steps for every device, your own first, when the browser has no install prompt', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Install app' }));
    const dlg = screen.getByRole('dialog', { name: 'Install ConceptLab' });
    expect(within(dlg).getByRole('region', { name: 'iPhone or iPad' })).toHaveTextContent('Add to Home Screen');
    expect(within(dlg).getByRole('region', { name: 'Android' })).toHaveTextContent('Install app');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('is hidden when the site already runs as an installed app', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('standalone'), media: q, addEventListener() {}, removeEventListener() {} }));
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });
});
