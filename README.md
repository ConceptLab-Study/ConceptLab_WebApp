# ConceptLab_WebApp# ConceptLab

**Watch how an algorithm solves your problem, one step at a time.** ConceptLab is a free, browser-based learning tool for computer science and maths students. Type in your own numbers, press Play (or Next) and see every comparison, swap and calculation, with the real C++ function beside it and a plain-English reason for each step.

No login. No backend. No database. Everything runs in your browser.

![Home page](ConceptLab/docs/screenshots/home.png)

## What you can do

- **Step through 30+ topics** with Play, Next, Previous, a speed control and keyboard shortcuts (arrow keys, Space).
- **Use your own input** on every page, or pick a ready-made example, including awkward ones (empty list, duplicates, negative edges).
- **Read the real C++ code** with the current line highlighted. Lines are kept short enough to read on a phone.
- **See worked solutions** on the Mathematics pages: Given, Required, numbered steps and a boxed answer in textbook notation.
- **Switch the code between C++, Python and pseudocode.** Python and pseudocode are translated from the C++ (Python is not available for every listing).
- **Share a link** that carries your input and step, **save pages** in the browser, or print / save as PDF.
- **Practice** with put-the-lines-in-order and "be the computer" questions, and a **function graph** page.
- **Compare two algorithms side by side** from one playback bar and see which did less work.
- **Run your own code** on the "Your own algorithm" page (C++ or JavaScript style) and step through it line by line.
- **Use the calculator** (scientific, fractions, statistics) from any page.
- **Report a problem** from any page. The form fills in the page and the step for you.
- **Install it** on a phone or computer home screen.

## Previews

| Step-by-step with C++ code | Compare two algorithms |
| --- | --- |
| ![Sorting page](ConceptLab/docs/screenshots/sorting.png) | ![Compare page](ConceptLab/docs/screenshots/compare.png) |

| Textbook worked solution | On a phone |
| --- | --- |
| ![Calculus page](ConceptLab/docs/screenshots/calculus.png) | <img src="ConceptLab/docs/screenshots/phone-graphs.png" width="260" alt="Graphs page on a phone"> |

## Topics

| Group | Pages |
| --- | --- |
| Your own code | Your own algorithm (step through pasted code) |
| Mathematics | Calculus, multivariable calculus, linear algebra |
| Statistics | Descriptive statistics, probability, distributions, estimation, hypothesis testing, regression and ANOVA, advanced statistics, Bayesian network |
| Basics | Bracket matching, stacks and queues, Fibonacci, divide and conquer (fast power, maximum subarray, inversions, closest pair, Karatsuba) |
| Data structures | Linked lists, trees (traversals, BST, AVL), hashing |
| Searching and sorting | Binary search, searching, sorting (six algorithms), string matching |
| Dynamic programming | Knapsack, LCS, edit distance, coin change and six more |
| Graphs | BFS, DFS, Dijkstra, Bellman-Ford, Prim, Kruskal, topological sort |
| Operating systems | CPU scheduling, page replacement, disk scheduling, memory allocation, Banker's algorithm, paging and segmentation, synchronization |

**Compare** has 14 problems, always two different algorithms: sorting, searching, page replacement, disk scheduling, CPU scheduling, memory allocation, string matching, graph search, shortest paths, spanning trees, hash tables, BST vs AVL, knapsack and Fibonacci.

## How it stays correct

- Every answer comes from a plain TypeScript solver that is tested on its own, apart from the screens.
- Formulas are read by a safe parser (math.js). The site never uses `eval()` on what you type.
- The C++ listings were compiled and checked against the page on thousands of random inputs, and deliberately broken listings were caught by the checks.
- AI is never used for a calculation. (An optional AI helper for pseudocode is built but switched off.)
- Known limits are written down honestly in [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev        # opens at http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site locally |
| `npm test` | Unit and screen tests |
| `npm run typecheck` | Check the types |
| `npm run build` | Build the site into `dist/` |
| `npm run test:e2e` | Browser tests (run `npx playwright install chromium` first) |

## Put it online

1. Push this folder to a GitHub repository.
2. On [vercel.com](https://vercel.com) choose **Add New, Project**, import the repository and press **Deploy**. Vercel detects Vite (build `npm run build`, output `dist`). `vercel.json` already sends every address to the app.
3. Optional: add `VITE_FEEDBACK_KEY` (a Web3Forms access key) under Environment Variables so the report form emails you directly. Without it, the form opens a ready-written Gmail message instead. See [`docs/FEEDBACK.md`](docs/FEEDBACK.md).

Never commit a `.env.local` file.

## Built with

TypeScript, React 19, Vite, Tailwind CSS v4, React Router, math.js, KaTeX, Vitest, Testing Library and Playwright. See [`docs/TECH_STACK.md`](docs/TECH_STACK.md).

## Project layout

- `src/modules/` : one folder per topic, with its solver, screen and tests.
- `src/modules/compare/` : the Compare page ([`docs/COMPARE.md`](docs/COMPARE.md)).
- `src/app/` : layout, menu, search, report form, About page.
- `docs/` : a short document for each topic, plus `CHANGELOG.md`, `KNOWN_ISSUES.md` and `MODULE_REGISTRY.md`.

New to the project? Read [`GETTING_STARTED.md`](GETTING_STARTED.md).

## Status

Version 0.47.0. About 1,723 unit tests and 192 browser tests pass. Not yet tested on a real phone.

## Author

Sharjeel Memon, FAST-NU Karachi. Feedback and bug reports are welcome through the in-site **Report** button.
