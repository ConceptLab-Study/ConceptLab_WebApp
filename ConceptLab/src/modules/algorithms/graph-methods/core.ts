import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';
import { parseGraph, type Graph } from '../graphs/solver';
import type { Fact, Strip, Table } from '../discrete/common';

export { at, plural, strip } from '../discrete/common';
export type { Fact, Strip, Table, Graph };
export { parseGraph };

export type NodeTone = 'unseen' | 'frontier' | 'current' | 'done';
export type EdgeTone = 'idle' | 'tree' | 'skipped' | 'candidate';
export interface GState {
  graph: { names: string[]; edges: { from: number; to: number; w: number }[]; directed: boolean; showWeights: boolean; nodeTone: NodeTone[]; edgeTone: EdgeTone[]; currentEdge: number | null; labels: string[] } | null;
  strips: Strip[]; table: Table | null; facts: Fact[]; status: 'running' | 'done';
}
export interface GResult { answer: string; final: string[] }
export type GTrace = ExecutionTrace<GState, GResult>;
interface Patch { edge?: number | null; labels?: string[]; strips?: Strip[]; table?: Table | null; facts?: Fact[]; end?: boolean }

/** Records a trace of a graph algorithm. The tones persist from step to step until they are changed. */
export class GRec {
  steps: ExecutionStep<GState>[] = [];
  nodeTone: NodeTone[];
  edgeTone: EdgeTone[];
  labels: string[];
  constructor(readonly g: Graph | null, readonly showWeights = false) {
    this.nodeTone = g ? g.names.map(() => 'unseen' as NodeTone) : [];
    this.edgeTone = g ? g.edges.map(() => 'idle' as EdgeTone) : [];
    this.labels = g ? g.names.map(() => '') : [];
  }
  snap(line: number | undefined, action: string, explanation: string, p: Patch = {}): void {
    const g = this.g;
    this.steps.push({
      line, action, explanation,
      state: {
        graph: g ? { names: g.names.slice(), edges: g.edges.map((e) => ({ ...e })), directed: g.directed, showWeights: this.showWeights, nodeTone: this.nodeTone.slice(), edgeTone: this.edgeTone.slice(), currentEdge: p.edge ?? null, labels: (p.labels ?? this.labels).slice() } : null,
        strips: p.strips ?? [], table: p.table ?? null, facts: p.facts ?? [], status: p.end ? 'done' : 'running',
      },
    });
  }
  done(result: GResult): GTrace { return { steps: this.steps, result }; }
}

export interface Arc { v: number; w: number; e: number }
/** Neighbour lists in the order the edges were written. An undirected edge appears in both lists. */
export function adjacency(g: Graph): Arc[][] {
  const adj: Arc[][] = g.names.map(() => []);
  g.edges.forEach((e, i) => { adj[e.from].push({ v: e.to, w: e.w, e: i }); if (!g.directed) adj[e.to].push({ v: e.from, w: e.w, e: i }); });
  return adj;
}
export function yesNo(text: string, label: string): boolean {
  const t = (text ?? '').trim().toLowerCase();
  if (t === 'yes' || t === 'y') return true;
  if (t === 'no' || t === 'n') return false;
  throw new Error(`${label}: write yes or no`);
}
export function vertexOf(g: Graph, name: string, label: string): number {
  const i = g.names.indexOf(name.trim());
  if (i < 0) throw new Error(`${label}: "${name.trim()}" is not in the graph. The vertices are ${g.names.join(', ')}`);
  return i;
}

export interface GField { label: string; hint: string; maxLength?: number; multiline?: boolean; rows?: number }
export interface GMethod {
  id: string; name: string; code: readonly string[]; fields: GField[];
  examples: { label: string; values: readonly string[] }[];
  time: string; summary: string; rule: string; shortcut: string; mistake: string;
  run(values: readonly string[]): GTrace;
}
export const dash = (g: Graph) => (g.directed ? '→' : '–');
export const edgeName = (g: Graph, e: number) => `${g.names[g.edges[e].from]}${dash(g)}${g.names[g.edges[e].to]}`;
