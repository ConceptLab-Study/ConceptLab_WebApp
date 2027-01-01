# Execution engine

Location: `src/engine/execution/`. This is the part of ConceptLab that keeps an algorithm's data, code line and explanation in step with each other.

## The step

```ts
interface ExecutionStep<State> {
  line?: number;       // 1-based line of the module's C++ listing that is executing
  action: string;      // short statement of what just happened
  explanation: string; // plain-language reason
  state: State;        // snapshot of the data after this step
}
interface ExecutionTrace<State, Result> { steps: ExecutionStep<State>[]; result: Result }
```

`State` is typed per module (for bracket matching it is `BracketState`). Snapshots are copies, so a later step never changes an earlier one.

## The rules

1. A solver records steps while it really runs. The animation is the trace, not a separate script.
2. The solver is pure TypeScript and is tested without React, including the exact sequence of steps.
3. The final answer and the last step must agree. Tests check this.
4. Visualizers and pages only render a step's state. They never recompute the answer.

## Playback

- `playback.ts`: `playbackReducer` with the actions `load`, `next`, `prev`, `reset`, `jump`, `play`, `pause`, `tick`, `setSpeed`. It is pure and has its own tests.
- `useExecution.ts`: wraps the reducer with a timer. Speeds are 0.5×, 1×, 2× and 4× of a one-second base interval. A new trace (new input) goes back to step 1.
- Behaviour decisions: Prev, Reset and Jump pause playback. Play at the last step starts again from the beginning. Playback stops itself on the last step. The step list is clamped, so a stale index can never read past the end.

## Adding a new algorithm

1. Create `src/modules/<area>/<name>/solver.ts`. Define a `State` type, a `PSEUDOCODE` array (the lines of the module's C++ listing), and a function that returns an `ExecutionTrace`. Record a step at each meaningful line.
2. Write tests: the answer, exact `line` sequences for small inputs, invariants on every step, and a comparison with an independent reference for many short inputs.
3. Build a page that calls `useExecution(trace.steps.length)`, shows `step.state` through existing visualizers, `CodeViewer` with `activeLine={step.line}`, and `PlaybackControls`.
4. Add a route in `src/app/App.tsx` (lazy loaded), then update `MODULE_REGISTRY.md`, `CHANGELOG.md` and `KNOWN_ISSUES.md`.
