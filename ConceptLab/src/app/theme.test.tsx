import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { THEME_KEY, nextTheme, readTheme } from './theme';

afterEach(() => { window.localStorage.clear(); document.documentElement.removeAttribute('data-theme'); });

describe('theme', () => {
  it('cycles auto, light, dark and back', () => {
    expect(nextTheme('system')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('system');
  });
  it('ignores junk in storage', () => {
    window.localStorage.setItem(THEME_KEY, 'purple');
    expect(readTheme()).toBe('system');
  });
  it('the header button sets data-theme and remembers the choice', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const btn = screen.getByRole('button', { name: /^Theme: Auto/ });
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    await user.click(btn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(THEME_KEY)).toBe('light');
    await user.click(screen.getByRole('button', { name: /^Theme: Light/ }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: /^Theme: Dark/ }));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(window.localStorage.getItem(THEME_KEY)).toBeNull();
  });
  it('starts from the saved choice', () => {
    window.localStorage.setItem(THEME_KEY, 'dark');
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /^Theme: Dark/ })).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
