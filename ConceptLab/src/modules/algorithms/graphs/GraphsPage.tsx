import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { GraphView } from '../../../visualizers/graph/GraphView';
import { distanceRows, hasDistanceTable } from './distanceTable';
import { plural } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_EDGES, MAX_NODES, describeGraph, needsDirected, parseGraph, traceGraph, type Graph, type GraphId, type GraphState,
} from './solver';

const EXAMPLES = [
  { label: 'Weighted textbook', edges: 'A B 7\nA C 9\nA F 14\nB C 10\nB D 15\nC D 11\nC F 2\nD E 6\nE F 9', directed: false, start: 'A' },
  { label: 'Directed, no cycle', edges: 'A B\nA C\nB D\nC D\nD E', directed: true, start: 'A' },
  { label: 'Negative edge', edges: 'S A 4\nS B 5\nB A -3\nA C 2', directed: true, start: 'S' },
  { label: 'Negative cycle', edges: 'A B 1\nB C -3\nC A 1', directed: true, start: 'A' },
  { label: 'Directed cycle', edges: 'A B\nB C\nC A\nC D', directed: true, start: 'A' },
  { label: 'Disconnected', edges: 'A B 2\nB C 4\nD E 3\nF', directed: false, start: 'A' },
  { label: 'One vertex', edges: 'A', directed: false, start: 'A' },
] as const;

type Made = { graph: Graph; start: number; trace: ReturnType<typeof traceGraph> } | { error: string };

export function GraphsPage() {
  const [id, setId] = useState<GraphId>('bfs');
  const [edgesText, setEdgesText] = useState<string>(EXAMPLES[0].edges);
  const [directed, setDirected] = useState<boolean>(EXAMPLES[0].directed);
  const [startText, setStartText] = useState<string>(EXAMPLES[0].start);
  const algo = ALGORITHMS[id];

  const choose = (next: GraphId) => {
    setId(next);
    const need = needsDirected(next);
    if (need === 'directed') setDirected(true);
    if (need === 'undirected') setDirected(false);
  };

  const made = useMemo((): Made => {
    try {
      const graph = parseGraph(edgesText, directed);
      let start = 0;
      if (algo.usesStart) {
        const name = startText.trim();
        start = graph.names.indexOf(name);
        if (start < 0) throw new Error(`The start vertex "${name}" is not in the graph. The vertices are ${graph.names.join(', ')}`);
      }
      return { graph, start, trace: traceGraph(id, graph, start) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid input' };
    }
  }, [id, edgesText, directed, startText, algo.usesStart]);
  const ok = 'trace' in made ? made : null;
  const total = ok ? ok.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = ok ? ok.trace.steps[Math.min(exec.index, total - 1)] : null;

  let view: RunView | null = null;
  if (ok && step) {
    const st = step.state as GraphState;
    const r = ok.trace.result;
    const n = ok.graph.names.length;
    const nm = (v: number) => st.names[v];
    const unknown = id === 'dijkstra' || id === 'bellman-ford' || id === 'prim' ? '∞' : '';
    const cell = (v: number): string => (id === 'kruskal' ? nm(st.comp[v]) : st.value[v] === null ? unknown : String(st.value[v]));
    const labels = st.names.map((_, v) => cell(v));
    const status = (v: number): string => {
      const tone = st.nodeTone[v];
      return tone === 'current' ? 'current' : tone === 'done' ? (id === 'dijkstra' || id === 'bellman-ford' ? 'final' : id === 'prim' || id === 'kruskal' ? 'in the tree' : 'done') : tone === 'frontier' ? (id === 'dfs' ? 'on the path' : 'waiting') : 'not seen';
    };
    const takenEdges = st.edgeTone.filter((t) => t === 'tree').length;
    const dash = st.directed ? '→' : '–';
    const edgeName = (e: number) => `${nm(st.edges[e].from)}${dash}${nm(st.edges[e].to)}`;

    const counters = {
      bfs: <><Stat label="Visited">{st.order.length} of {n}</Stat><Stat label="Queue size">{st.frontier.length}</Stat><Stat label="Current">{st.current === null ? '–' : nm(st.current)}</Stat></>,
      dfs: <><Stat label="Visited">{st.order.length} of {n}</Stat><Stat label="Depth">{st.frontier.length}</Stat><Stat label="Current">{st.current === null ? '–' : nm(st.current)}</Stat></>,
      dijkstra: <><Stat label="Finished">{st.order.length} of {n}</Stat><Stat label="Current">{st.current === null ? '–' : nm(st.current)}</Stat><Stat label="Edges checked">{st.looked}</Stat><Stat label="Updates">{st.updates}</Stat></>,
      'bellman-ford': <><Stat label="Round">{st.round} of {n}</Stat><Stat label="Edges checked">{st.looked}</Stat><Stat label="Updates">{st.updates}</Stat></>,
      prim: <><Stat label="In the tree">{st.order.length} of {n}</Stat><Stat label="Tree weight">{st.total}</Stat><Stat label="Edges checked">{st.looked}</Stat></>,
      kruskal: <><Stat label="Edges taken">{takenEdges}</Stat><Stat label="Tree weight">{st.total}</Stat><Stat label="Edges looked at">{st.looked}</Stat></>,
      topo: <><Stat label="Output">{st.order.length} of {n}</Stat><Stat label="Queue size">{st.frontier.length}</Stat><Stat label="Current">{st.current === null ? '–' : nm(st.current)}</Stat></>,
    }[id];

    const rows = hasDistanceTable(id) ? distanceRows(id, ok.trace.steps as never, exec.index) : [];
    const showParent = id !== 'kruskal' && id !== 'topo';
    view = {
      answer: describeGraph(id, r, ok.graph, ok.start),
      visual: (<>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <GraphView names={st.names} edges={st.edges} directed={st.directed} showWeights={algo.usesWeights} nodeTone={st.nodeTone} edgeTone={st.edgeTone} currentEdge={st.currentEdge} labels={labels} />
          <div className="space-y-3 text-sm">
            {algo.frontierLabel && id !== 'kruskal' && (
              <div>
                <h3 className="mb-1 font-medium text-slate-700">{algo.frontierLabel}</h3>
                {st.frontier.length === 0
                  ? <p className="text-slate-500">empty</p>
                  : <ul aria-label={algo.frontierLabel} className="flex flex-wrap gap-1">{st.frontier.map((v, i) => <li key={`${v}-${i}`} className="rounded border border-brand-600 bg-brand-50 px-2 py-0.5 font-mono">{nm(v)}</li>)}</ul>}
              </div>
            )}
            {id === 'kruskal' && (
              <div>
                <h3 className="mb-1 font-medium text-slate-700">Edges by weight</h3>
                {st.sorted.length === 0
                  ? <p className="text-slate-500">not sorted yet</p>
                  : (
                    <ol aria-label="Edges by weight" className="space-y-0.5">
                      {st.sorted.map((e) => {
                        const state = st.currentEdge === e ? 'looking' : st.edgeTone[e] === 'tree' ? 'taken' : st.edgeTone[e] === 'skipped' ? 'skipped (cycle)' : 'waiting';
                        return (
                          <li key={e} className={`flex justify-between gap-3 font-mono ${st.currentEdge === e ? 'font-semibold' : ''}`}>
                            <span>{edgeName(e)} <span className="text-slate-600">({st.edges[e].w})</span></span>
                            <span className="font-sans text-slate-700">{state}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
              </div>
            )}
            <table aria-label="Vertices" className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-left text-slate-600">
                  <th className="py-1 pr-3 font-medium">Vertex</th>
                  <th className="py-1 pr-3 font-medium">{algo.valueLabel}</th>
                  {showParent && <th className="py-1 pr-3 font-medium">Previous</th>}
                  <th className="py-1 font-medium">State</th>
                </tr>
              </thead>
              <tbody>
                {st.names.map((name, v) => (
                  <tr key={v} className={`border-b border-slate-200 ${st.current === v ? 'font-semibold' : ''}`}>
                    <td className="py-1 pr-3 font-mono">{name}</td>
                    <td className="py-1 pr-3 font-mono">{cell(v) === '' ? '–' : cell(v)}</td>
                    {showParent && <td className="py-1 pr-3 font-mono">{st.parent[v] === null ? '–' : nm(st.parent[v]!)}</td>}
                    <td className="py-1">{id === 'topo' && st.order.includes(v) ? `output #${st.order.indexOf(v) + 1}` : status(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {rows.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <h3 className="mb-1 text-sm font-medium text-slate-700">{id === 'prim' ? 'Key table (one row per vertex added)' : id === 'dijkstra' ? 'Distance table (one row per vertex picked)' : 'Distance table (one row per round)'}</h3>
            <table aria-label="Iteration table" className="border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600">
                  <th className="py-1 pr-4 text-left font-medium">{id === 'bellman-ford' ? 'Iteration' : 'Picked'}</th>
                  {st.names.map((name) => <th key={name} scope="col" className="min-w-10 px-2 py-1 text-center font-mono font-medium">{name}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri} className="border-b border-slate-200">
                    <th scope="row" className="py-1 pr-4 text-left font-mono font-medium">{row.label}</th>
                    {row.values.map((val, v) => (
                      <td key={v} className={`px-2 py-1 text-center font-mono ${row.chosen === v ? 'bg-brand-100 font-bold text-slate-900' : row.changed[v] ? 'bg-amber-100 font-semibold text-slate-900' : row.finished[v] && id !== 'bellman-ford' ? 'text-slate-600' : 'text-slate-900'}`}>
                        {val === null ? '∞' : val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-slate-600">Highlighted: the vertex picked in that row; amber: values that changed. Plain grey values are already final.</p>
          </div>
        )}
      </>),
      legend: <>
        <Swatch className="border-brand-600 bg-brand-50">waiting</Swatch>
        <Swatch className="border-brand-700 bg-brand-700">current</Swatch>
        <Swatch className="border-brand-700 bg-brand-100">finished</Swatch>
        <Swatch className="border-brand-700 bg-brand-700">edge in the result</Swatch>
        <Swatch className="border-amber-600 bg-amber-500">edge being looked at</Swatch>
        <Swatch className="border-rose-700 bg-rose-100">edge skipped</Swatch>
      </>,
      counters,
      code: algo.code,
      line: step.line,
      action: step.action,
      explanation: step.explanation,
      exec,
      total,
      complexity: `${algo.name}: ${algo.time}. This graph has ${plural(n, 'vertex', 'vertices')} and ${plural(ok.graph.edges.length, 'edge')}.${id === 'dijkstra' || id === 'prim' ? ' The simple array version is shown; a priority queue would be faster on large sparse graphs.' : ''}`,
    };
  }

  return (
    <AlgoLayout
      title="Graphs"
      intro="Traverse a graph, find shortest paths, build a minimum spanning tree, or order the tasks of a directed graph. Write the edges and watch the algorithm walk through them."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<GraphId, string>} value={id} onChange={choose} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Edges" hint={`one per line: from to weight, up to ${MAX_EDGES}`} value={edgesText} onChange={setEdgesText} multiline rows={6} maxLength={500} />
          <div className="space-y-3">
            {algo.usesStart && <Field label="Start vertex" value={startText} onChange={setStartText} maxLength={3} />}
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input type="checkbox" checked={directed} onChange={(e) => setDirected(e.target.checked)} className="size-4 accent-brand-700" />
              Directed graph
            </label>
          </div>
        </div>
        <p className="text-xs text-slate-600">
          Up to {MAX_NODES} vertices, named with 1 to 3 letters or digits, in order of first appearance. The weight is optional (1 if left out; a whole number from −99 to 99) and is used only by {ALGORITHM_IDS.filter((k) => ALGORITHMS[k].usesWeights).map((k) => ALGORITHMS[k].name).join(', ')}. A line with one word adds a vertex with no edges. Neighbours are visited in the order the edges are written, and ties go to the vertex that appeared first.
        </p>
        <ExampleButtons labels={EXAMPLES.map((e) => e.label)} onPick={(i) => { setEdgesText(EXAMPLES[i].edges); setDirected(EXAMPLES[i].directed); setStartText(EXAMPLES[i].start); }} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
