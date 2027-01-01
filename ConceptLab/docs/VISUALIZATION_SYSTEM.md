# Visualization system

Visualizers are small, specialised components. Each takes plain props and draws them. None of them calculate anything.

## Built

| Component | Location | Used for |
| --- | --- | --- |
| `ArrayStrip` | `src/visualizers/arrays/` | Cells with indices, a tone per cell (default, done, active, bad, dim) and pointer labels such as `i` |
| `BarChart` | `src/visualizers/charts/` | Bars with the value above and the index below, five tones (default, active, done, marked, faded) and pointer captions |
| `StackVisualizer` | `src/visualizers/stacks/` | A vertical stack with the top first, a "popped" card, and reserved rows so the layout does not jump |
| `AlignedRows` | `src/visualizers/arrays/` | Several rows of cells sharing one scroll area and column width, with an offset so a pattern can sit under a text (string matching) |
| `QueueVisualizer` | `src/visualizers/queues/` | A horizontal queue, front first, with front and rear captions and a "left the queue" box |
| `GanttChart` | `src/visualizers/charts/` | One block per stretch of CPU time, 22 px per time unit, colours per process, idle time dashed, time marks below |
| `FrameTable` | `src/visualizers/tables/` | Page frames after each reference, with a Hit or Fault row and a Replaced row |
| `HeadPath` | `src/visualizers/disk/` | Cylinders left to right and time downwards (SVG with a text summary), dashed jumps, waiting requests as ticks |
| `MemoryBlocks` | `src/visualizers/memory/` | Each block as a bar of coloured allocations plus free space, with the block being checked and the best candidate outlined |
| `CodeViewer` | `src/components/code-viewer/` | Numbered C++ code with one active line (title "C++ code") (`aria-current="step"`) |
| `StepExplanation` | `src/components/step-explanation/` | The "what happened and why" box under every algorithm (`data-testid` action and explanation) |
| `PlaybackControls` | `src/components/playback/` | Reset, previous, play or pause, next, speed, a jump slider and "Step n of m" |

## Reuse so far

| Piece | Bracket matching | Binary search | Sorting | Searching | Changed for a later user? |
| --- | --- | --- | --- | --- | --- |
| Engine (`useExecution`, playback reducer, step type) | yes | yes | yes | yes | No |
| `PlaybackControls` | yes | yes | yes | yes | No |
| `CodeViewer` | yes | yes | yes | yes | No (it takes the code lines as a prop, so the sorting page swaps it per algorithm) |
| `ArrayStrip` | yes | yes | no | yes | Yes, cells may now grow wider so combined pointer labels such as `L/M/H` fit |
| `StepExplanation` | yes | yes | yes | yes | New. Extracted from the bracket page when the second page needed the same box |
| `StackVisualizer` | yes | no | no | no | n/a |
| `BarChart` | no | no | yes | no | New for sorting |

The searching page needed no new or changed visualizer: `ArrayStrip` already draws cells, tones and one caption per cell, which covers pointers (`L`, `R`, `i`) and a highlighted window. The sliding window's best window uses the same pale "done" tone, which is subtle (see known issues).

Binary search also shows the limit of the array strip: it has one pointer label per cell, so two or more pointers on the same cell are joined into one string. Sorting did not need `ArrayStrip` changes: it uses the new `BarChart`, where comparisons use the `active` tone and the pivot or minimum uses the `marked` tone. Bars do not slide past each other; a swap is shown as two bars changing places between steps.

### Linked lists and trees (version 0.9.0)

`ListView` (`src/visualizers/lists/`) draws a box per node (value and pointer cell) and one arrow per `next` pointer. The page gives it the real pointers of every step, so a reversal shows arrows turning round. Nodes sit in a layout chosen by the algorithm (final order for insert and delete, original order for reverse, two rows for merge). Straight arrows join neighbours, curves above skip forward, curves below go backward or loop back, and a removed node is faded. Named pointers sit above their node. A long list scrolls sideways inside its own box on a phone.

`TreeView` (`src/visualizers/tree/`) places each node at its in-order position across and its depth down, so nothing overlaps. It draws only nodes reachable from the root, a thick ring on the current node, tones for visited, found, new, removed and unbalanced, and (for AVL) the height and balance under each node. It tolerates a broken tree with a loop. Both use fixed hex colours so the letters stay readable in dark mode.

### Graphs (version 0.8.0)

`GraphView` (`src/visualizers/graph/`) draws vertices on a circle (one and two vertices have fixed positions) with weight labels and arrowheads when directed. It only draws what it is given: vertex tones (`unseen`, `frontier`, `current`, `done`), edge tones (`idle`, `tree`, `skipped`, `candidate`), the edge being looked at and small labels under vertices. Colours are fixed hex values so dark mode keeps the letters readable. The SVG scales to the container width, so on a phone the text is smaller. Opposite directed edges are offset so both can be seen. The graphs page reuses the engine, `AlgoLayout`, `CodeViewer`, `PlaybackControls` and `StepExplanation`.

### Reuse in Round A and B (version 0.7.0)

| Piece | Stacks and queues | Fibonacci | String matching | CPU | Page replacement | Disk | Memory |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Engine, `PlaybackControls`, `CodeViewer`, `StepExplanation` | yes | yes | yes | yes | yes | yes | yes |
| `AlgoLayout` | yes | yes | yes | yes | yes | yes | yes |
| `ArrayStrip` | yes | yes | no | no | no | no | no |
| `StackVisualizer` | yes | yes (call stack) | no | no | no | no | no |
| `QueueVisualizer` | yes | no | no | no (the ready queue is drawn as coloured chips) | no | no | no |
| `AlignedRows` | no | no | yes | no | no | no | no |
| `GanttChart` | no | no | no | yes | no | no | no |
| `FrameTable` | no | no | no | no | yes | no | no |
| `HeadPath` | no | no | no | no | no | yes | no |
| `MemoryBlocks` | no | no | no | no | no | no | yes |

Changes to existing pieces: `ArrayStrip` cells grow for long labels (`min-w-9`, was fixed), and `StackVisualizer`'s label column is `min-w-4` (was `w-4`). Process and block colours are fixed hex values (`PALETTE` in `src/utils/format.ts`) with white text, so they read the same in dark mode.

## How a module uses them

The page turns a step's `state` into visualizer props. For bracket matching, `cellTones(state)` decides which characters are done, active or wrong, and the stack items come straight from `state.stack`.

## Not built yet

Node and pointer (linked lists, trees), graph, matrix and grid (dynamic programming), function plotter, number line. Build each when a module needs it, and give it the same kind of prop-only interface.

## Accessibility and motion

Cells and stack items have text labels, colour is never the only signal (the active cell is also marked with a pointer and the highlighted code line has `aria-current`), and transitions are switched off for users who prefer reduced motion. All colours come from Tailwind variables, so dark mode works without extra code.

### Recursion tree and iteration table (version 0.10.0)

- `visualizers/recursion/RecursionTree` draws one box per call from a parent-first list of `{label, parent, status, result}`. Pass the whole final tree; nodes with status `hidden` are not drawn but keep their place, so the picture does not shift during playback. `layout.ts` places leaves in consecutive columns and each parent over its children.
- `graphs/distanceTable.ts` turns a Dijkstra, Bellman-Ford or Prim trace into the textbook table rows (marker lines: pick, round, add).
