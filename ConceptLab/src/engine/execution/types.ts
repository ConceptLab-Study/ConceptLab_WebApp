/**
 * One recorded moment of an algorithm run.
 *
 * Solvers generate these from their real execution. `State` is typed per module, so each
 * visualizer receives exactly the shape it knows how to draw.
 */
export interface ExecutionStep<State> {
  /** 1-based line of the module's pseudocode that is executing, if any. */
  line?: number;
  /** Short statement of what just happened. */
  action: string;
  /** Plain-language explanation of why. */
  explanation: string;
  /** Snapshot of the algorithm's data after this step. Never mutated later. */
  state: State;
}

export interface ExecutionTrace<State, Result> {
  steps: ExecutionStep<State>[];
  result: Result;
}
