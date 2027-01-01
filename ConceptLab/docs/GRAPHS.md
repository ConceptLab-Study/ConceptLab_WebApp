# Graphs

Page: `/algorithms/graphs`. Code: `src/modules/algorithms/graphs/`. Drawing: `src/visualizers/graph/GraphView.tsx`.

| Algorithm | Answer | Notes |
| --- | --- | --- |
| BFS | Visit order | Queue, neighbours in the order the edges are written |
| DFS | Visit order | Recursive, same neighbour order |
| Dijkstra | Shortest distances | O(V²) array version. Refuses negative weights and points to Bellman-Ford |
| Bellman-Ford | Shortest distances or "negative cycle" | Up to V rounds; an update in round V means a cycle |
| Prim | MST weight | Array version, undirected graphs only |
| Kruskal | MST weight and edges | Stable sort + union-find, undirected graphs only |
| Topological sort | Order or "cycle" | Kahn's algorithm, lowest vertex first, directed graphs only |

Input: one edge per line, `from to weight` (weight optional, default 1, whole number -99 to 99). A line with one word adds a vertex with no edges. Up to 12 vertices (1 to 3 characters, numbered by first appearance) and 30 edges. A "Directed graph" box and a start vertex (only for algorithms that use one). Seven examples, including a negative edge, a negative cycle, a cycle, a disconnected graph and one vertex.

Textbook graph (A B 7, A C 9, A F 14, B C 10, B D 15, C D 11, C F 2, D E 6, E F 9): BFS A B C F D E, DFS A B C D E F, distances from A: 0 7 9 11 20 20, MST weight 33 (C-F, D-E, A-B, A-C, E-F).

## Conventions
- Rejected: self-loops, duplicate edges (`A B` and `B A` count as the same undirected edge), more than 3 values on a line.
- Undirected edges are two arcs for Bellman-Ford, so a negative undirected edge is a negative cycle.
- Ties go to the vertex that appeared first.
- Opening a graph for Prim/Kruskal ticks "Directed" off and topological sort ticks it on.

## Files
`solver.ts` (parser, `traceGraph`, seven C++ listings), `GraphsPage.tsx`, `GraphView.tsx`, tests: `solver.test.ts` (36, with Floyd-Warshall, brute-force forests and reachability as independent checks on random graphs), `page.test.tsx`, `GraphView.test.tsx` (9), `tests/e2e/graphs.spec.ts`.

## Iteration table (0.10.0)

Dijkstra, Bellman-Ford and Prim show the classroom table under the drawing: vertices across the top, a "start" row of ∞ (0 for the source), then one row per vertex picked or per round. The picked vertex is highlighted, changed values are amber, finished values fade. Code: `distanceTable.ts` (`distanceRows`), tested in `__tests__/distanceTable.test.ts`.
