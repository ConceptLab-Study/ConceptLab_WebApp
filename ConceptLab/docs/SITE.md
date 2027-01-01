# Site shell: home, About, header, footer, playback bar

- **Home** (`app/routes/HomePage.tsx`): hero with the logo, two actions, four counts (read from `app/modules.ts`, so they stay right), a three-step "How it works", and every solver grouped by subject with one accent colour per subject.
- **About** (`/about`, `app/routes/AboutPage.tsx`): what it is, how to use it with the keyboard keys, how answers are kept correct, privacy, what is planned, and the creator. The name, role and optional GitHub, LinkedIn and email links are in `app/siteInfo.ts`; a link left empty is hidden.
- **Header and footer** (`app/layouts/AppLayout.tsx`): sticky header with the logo, Calculator, Algorithms menu, About and the theme button; the current page is marked. The footer is on every page.
- **Logo** (`app/components/Logo.tsx`, `public/favicon.svg`): a lab flask holding a small three-node graph, on an indigo to teal gradient.
- **Colours** (`index.css`, `modules/calculator/theme.css`): indigo and teal brand pair, light and dark values; cards use `--card` and `--card-line`; subject accents use CSS `light-dark()`.
- **Playback bar** (`components/playback/PlaybackControls.tsx`): fixed to the bottom of the window, so the buttons do not move when the page above them grows. A spacer keeps the last lines clear of it. The explanation box has a minimum height.
- **Keyboard**: left and right arrows step, Space plays or pauses. Ignored while typing, on the slider, in the calculator, with Ctrl/Cmd/Alt, and for Space on buttons outside the bar.
