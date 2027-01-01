# Code view, sharing and saving (0.26.0)

## Code languages
Each algorithm keeps its C++ listing as an array of lines. `translate(code, 'python' | 'pseudo')` turns it into another language. Each output line remembers which C++ lines it came from, so the highlighted line follows the step in every language.

- The translator reads the listings' regular style: it joins continuation lines, tracks brace depth, and rewrites loops, conditions, declarations and common library calls.
- When it meets something it cannot turn into Python safely it returns `ok: false` with reasons, and the viewer shows the C++ with a note. Pseudocode has no such limit.
- The chosen language is stored in `localStorage` under `conceptlab-code-lang`.
- Coverage (0.42.0 audit): 130 of 244 listings translate to Python; the reasons the other 114 do not are listed in KNOWN_ISSUES.md.
- Tests: `translate.test.ts` runs every listing found under `src/modules/**/solver.ts` and checks the Python for leftover C++ symbols; a separate run compared translated Python with brute force for about 25 listings.

## Share links
`?s=` holds base64url JSON of the visible inputs (by label), plus `@step`. On opening, the page restores them at several short delays because lazy pages mount late.

## Saved pages
`conceptlab-saved` in `localStorage`; the home page lists them.

## Titles and link previews
`pageMeta.ts` gives each route a title and description. `scripts/meta-pages.mjs` runs after `vite build` and writes `dist/<route>/index.html` with its own title and Open Graph tags. Set `SITE_URL` in Vercel to the real address.
