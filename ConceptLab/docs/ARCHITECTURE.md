# Architecture

Layers:

- **Platform** (`src/app/`): routes, layout, navigation. `src/app/modules.ts` is the single list of areas, subjects and solver pages (path, title, subject, description and how to load it). The menus, home page, routes, search and page titles read it. To add a page or subject see `docs/ADDING_A_SUBJECT.md`.
- **Modules** (`src/modules/<name>/`): each has `solvers/` (pure TypeScript, no React), `ui/` (React screens) and `__tests__/`.
- **Execution engine** (`src/engine/execution/`): the step format, the playback reducer and the `useExecution` hook. See `docs/EXECUTION_ENGINE.md`.
- **Visualizers** (`src/visualizers/`): `arrays/ArrayStrip` and `AlignedRows`, `charts/BarChart` and `GanttChart`, `stacks/StackVisualizer`, `queues/QueueVisualizer`, `tables/FrameTable`, `disk/HeadPath` and `memory/MemoryBlocks`, `graph/GraphView`, `lists/ListView` and `tree/TreeView`. They draw the state they are given. See `docs/VISUALIZATION_SYSTEM.md`.
- **Shared components** (`src/components/`): `playback/PlaybackControls`, `code-viewer/CodeViewer`, `step-explanation/StepExplanation` and `algo-ui/AlgoLayout`. A page built on `AlgoLayout` only supplies its inputs and, for the current step, a `RunView` (answer, visual, counters, code, highlighted line, action, explanation, complexity); the layout does the rest, so new pages are mostly one solver plus one small mapping.
- **Shared helpers** (`src/utils/`): small functions used by more than one module, such as `parseNumberList`. A module must never import from another module, only from `engine`, `components`, `visualizers` and `utils`. Shared code must not import from `modules/`; six older visualizers still take types from a module and are listed as exceptions in `app/boundaries.test.ts`.

Rules: solvers never import React. A solver records its steps while it really runs; visualizers never calculate. UI renders solver output and does not calculate. Heavy modules load lazily (see `src/app/App.tsx`).

Styling: Tailwind utilities. The calculator's dark mode lives in `src/modules/calculator/theme.css` and works by swapping Tailwind's colour variables for `prefers-color-scheme: dark`.
