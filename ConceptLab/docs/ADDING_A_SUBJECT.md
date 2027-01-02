# Adding a subject or a page

The menus, home page, routes, search, page titles and share previews are all built from `src/app/modules.ts`. A new subject needs no change to any of them.

## Example: a Computer Networks subject with one page

### 1. Register the subject

In `src/app/modules.ts`, add one line to `SUBJECTS`:

```ts
{ name: 'Computer networks', area: 'Computer systems', blurb: 'Addressing, routing and reliable delivery.' },
```

- `area` must be one of `AREAS`. Computer networks and computer architecture both belong in `Computer systems`. Add a new area to `AREAS` only if no existing one fits.
- A subject with no pages is not shown, so nothing half-built appears in the menu.

### 2. Write the module

Keep the calculation and the screen apart, in a new folder:

```
src/modules/algorithms/networks/
  subnetting.ts          the solver and its C++ listing. No React.
  SubnettingPage.tsx     the screen
  __tests__/             solver and screen tests
```

Pick the simpler of two page layouts:

- **Text inputs, tables and rows of cells:** write each method as a `MethodInfo` (see `modules/algorithms/discrete/common.ts`; `counting.ts` is an example) and render `<DiscretePage title="..." intro="..." methods={METHODS} />`.
- **Your own picture or inputs:** write a solver that returns an execution trace (`docs/EXECUTION_ENGINE.md`) and render `components/algo-ui/AlgoLayout`. `modules/algorithms/hashing/` is a complete example.

Both give the same order on screen: set up, watch it run, code, method notes, with the playback bar. `DiscretePage` currently lives inside the discrete maths module. A module must not import another module, so before a second subject uses it, move `DiscretePage.tsx` and `common.ts` to a shared folder (for example `src/components/topic-page/`) and update the imports. That is a mechanical move, covered by the existing tests.

If the page needs a new kind of drawing (a network topology, a pipeline diagram), add it under `src/visualizers/`. Use the `--viz-*` colour variables from `src/index.css` so that it works in light and dark.

### 3. Register the page

Add one entry to `ALGORITHM_PAGES`. Keep `blurb` before `load`, because `scripts/meta-pages.mjs` reads them in that order:

```ts
{ path: '/algorithms/subnetting', title: 'Subnetting', group: 'Computer networks', blurb: 'Network address, broadcast address and host range', load: () => import('../modules/algorithms/networks/SubnettingPage').then((m) => m.SubnettingPage) },
```

Every solver page lives under `/algorithms/`.

### 4. Add the beginner guide

In `src/app/beginnerGuides.ts`, add an entry under the same path with `goal`, `picture`, at least three `words`, `watch` and `tryThis`. A test fails until every page has one.

### 5. Update the tests and documents

- `src/app/App.test.tsx` states the number of pages (`toHaveLength(56)`). Raise it.
- Add the page to `docs/MODULE_REGISTRY.md` and `docs/CHANGELOG.md`.
- Remove the subject from `PLANNED` in `src/app/routes/AboutPage.tsx`.

### 6. Check

```
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Then open the page on a narrow window and in dark mode.
