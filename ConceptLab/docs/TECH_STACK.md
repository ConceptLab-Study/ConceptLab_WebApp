# Tech stack

| Area | Choice |
| --- | --- |
| Language | TypeScript |
| UI | React 19, Vite |
| Routing | React Router |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Maths | math.js, loaded as a small custom build (only the functions the calculator needs) |
| Unit and screen tests | Vitest, jsdom, Testing Library |
| Browser tests | Playwright |
| Deployment | Vercel (`vercel.json` rewrites all paths to `index.html`) |

Not installed yet, on purpose: Framer Motion, Recharts, Plotly, React Flow, Monaco. Add each when a module needs it.
