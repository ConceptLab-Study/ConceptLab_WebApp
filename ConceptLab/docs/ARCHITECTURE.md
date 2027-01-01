# Architecture

Layers:

- **Platform** (`src/app/`): routes, layout, navigation. `src/app/modules.ts` is the single list of algorithm pages (path, title, group, one-line description); the Algorithms menu and the home page both read it, and `App.tsx` maps the same paths to lazy pages. To add a page: add it to `modules.ts`, to the `pages` object in `App.tsx`, and write the module.
- **Modules** (`src/modules/<name>/`): each has `solvers/` (pure TypeScript, no React), `ui/` (React screens) and `__tests__/`.
- **Execution engine** (`src/engine/execution/`): the step format, the playback reducer and the `useExecution` hook. See `docs/EXECUTION_ENGINE.md`.
- **Visualizers** (`src/visualizers/`): `arrays/ArrayStrip` and `AlignedRows`, `charts/BarChart` and `GanttChart`, `stacks/StackVisualizer`, `queues/QueueVisualizer`, `tables/FrameTable`, `disk/HeadPath` and `memory/MemoryBlocks`, `graph/GraphView`, `lists/ListView` and `tree/TreeView`. They draw the state they are given. See `docs/VISUALIZATION_SYSTEM.md`.
- **Shared components** (`src/components/`): `playback/PlaybackControls`, `code-viewer/CodeViewer`, `step-explanation/StepExplanation` and `algo-ui/AlgoLayout`. A page built on `AlgoLayout` only supplies its inputs and, for the current step, a `RunView` (answer, visual, counters, code, highlighted line, action, explanation, complexity); the layout does the rest, so new pages are mostly one solver plus one small mapping.
- **Shared helpers** (`src/utils/`): small functions used by more than one module, such as `parseNumberList`. A module must never import from another module, only from `engine`, `components`, `visualizers` and `utils`.

Rules: solvers never import React. A solver records its steps while it really runs; visualizers never calculate. UI renders solver output and does not calculate. Heavy modules load lazily (see `src/app/App.tsx`).

Styling: Tailwind utilities. The calculator's dark mode lives in `src/modules/calculator/theme.css` and works by swapping Tailwind's colour variables for `prefers-color-scheme: dark`.
