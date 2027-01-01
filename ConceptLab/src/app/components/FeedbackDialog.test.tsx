import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); localStorage.clear(); });

async function fill(user: ReturnType<typeof userEvent.setup>, dlg: HTMLElement) {
  await user.selectOptions(within(dlg).getByLabelText('What kind of problem is it?'), 'Confusing step');
  const step = within(dlg).getByLabelText('Which step?');
  await user.clear(step); await user.type(step, 'Step 5 of 12');
  await user.type(within(dlg).getByLabelText(/What were you trying to do/), 'Binary search for 23 in the list 2 5 8 12 16 23');
  await user.type(within(dlg).getByLabelText('What confused you or went wrong?'), 'Step 5 says mid is 3 but I got 4 when I did it by hand.');
  await user.type(within(dlg).getByLabelText(/What did you expect/), 'Show how the middle is worked out.');
  await user.selectOptions(within(dlg).getByLabelText(/How would you describe yourself/), 'Complete beginner');
}

describe('feedback dialog', () => {
  it('opens from the header and the footer on any page, knows the page, and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/algorithms/binary-search']}><App /></MemoryRouter>);
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Report a problem' }));
    const dlg = await screen.findByRole('dialog', { name: 'Report a problem' });
    expect(dlg).toHaveTextContent('Binary search');
    expect(within(dlg).getByLabelText('Which step?')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(within(screen.getByRole('contentinfo')).getByRole('button', { name: 'Report a problem' }));
    expect(await screen.findByRole('dialog', { name: 'Report a problem' })).toBeInTheDocument();
  });

  it('does not send an empty or junk report and says what is missing', async () => {
    vi.stubEnv('VITE_FEEDBACK_KEY', 'k');
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/about']}><App /></MemoryRouter>);
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Report a problem' }));
    const dlg = await screen.findByRole('dialog', { name: 'Report a problem' });
    await user.click(within(dlg).getByRole('button', { name: 'Send report' }));
    expect(within(dlg).getAllByRole('alert').length).toBeGreaterThanOrEqual(5);
    await user.type(within(dlg).getByLabelText('What confused you or went wrong?'), 'asdf asdf asdf asdf asdf asdf');
    await user.click(within(dlg).getByRole('button', { name: 'Send report' }));
    expect(f).not.toHaveBeenCalled();
  });

  it('sends a complete report with a tagged subject and shows thanks', async () => {
    vi.stubEnv('VITE_FEEDBACK_KEY', 'k');
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', f);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/algorithms/binary-search']}><App /></MemoryRouter>);
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Report a problem' }));
    const dlg = await screen.findByRole('dialog', { name: 'Report a problem' });
    await fill(user, dlg);
    await user.click(within(dlg).getByRole('button', { name: 'Send report' }));
    expect(await within(dlg).findByRole('status')).toHaveTextContent('Thanks');
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body.subject).toMatch(/^\[ConceptLab\] \[Confusing step\] Binary search - Step 5 of 12$/);
  });

  it('opens a ready Gmail message (and copies it) when sending is not switched on', async () => {
    vi.stubEnv('VITE_FEEDBACK_KEY', '');
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const open = vi.fn(); vi.stubGlobal('open', open);
    render(<MemoryRouter initialEntries={['/algorithms/sorting']}><App /></MemoryRouter>);
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Report a problem' }));
    const dlg = await screen.findByRole('dialog', { name: 'Report a problem' });
    expect(within(dlg).queryByRole('button', { name: /copy/i })).toBeNull();
    await fill(user, dlg);
    await user.click(within(dlg).getByRole('button', { name: 'Send report' }));
    expect(open).toHaveBeenCalledTimes(1);
    const url = String(open.mock.calls[0][0]);
    expect(url).toMatch(/^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=sharjeelinkchi%40gmail\.com&su=/);
    expect(decodeURIComponent(url)).toContain('[ConceptLab] [Confusing step] Sorting');
    expect(decodeURIComponent(url)).toContain('Show how the middle is worked out.');
    expect(await within(dlg).findByRole('status')).toHaveTextContent('Gmail');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Show how the middle is worked out.'));
  });
});
