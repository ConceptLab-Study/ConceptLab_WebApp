# Site shell: home, About, header, footer, playback bar

- **Home** (`app/routes/HomePage.tsx`): heading and two actions, a count of pages and subjects (read from `app/modules.ts`), saved pages, every solver grouped by area and subject, and a three-step "How it works".
- **About** (`/about`, `app/routes/AboutPage.tsx`): what it is, how to use it with the keyboard keys, how answers are kept correct, privacy, what is planned, and the creator. The name, role and optional GitHub, LinkedIn and email links are in `app/siteInfo.ts`; a link left empty is hidden.
- **Header and footer** (`app/layouts/AppLayout.tsx`): sticky header with the logo, the Subjects menu, Lessons, Compare, Calculator, About and page tools; below 1024 px a menu button opens a drawer. Solver pages show "Area / Subject" above the title. The footer is on every page.
- **Logo** (`app/components/Logo.tsx`, `public/brand/`): an open book under a C-shaped mark, with a light-blue page version for dark mode.
- **Colours and type** (`index.css`, `modules/calculator/theme.css`): brand blue and navy as `brand-*` tokens, `--viz-*` tokens for diagrams, Sora. Buttons use #2563EB rather than the brand board's #3B82F6 because white text on #3B82F6 does not reach the 4.5:1 contrast that WCAG AA asks for.
- **Playback bar** (`components/playback/PlaybackControls.tsx`): fixed to the bottom of the window, so the buttons do not move when the page above them grows. A spacer keeps the last lines clear of it. The explanation box has a minimum height.
- **Keyboard**: left and right arrows step, Space plays or pauses. Ignored while typing, on the slider, in the calculator, with Ctrl/Cmd/Alt, and for Space on buttons outside the bar.
