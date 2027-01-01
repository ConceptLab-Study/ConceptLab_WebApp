# Trees

Page: `/algorithms/trees`. Code: `src/modules/algorithms/trees/`. Drawing: `src/visualizers/tree/TreeView.tsx`.

| Algorithm | Answer | Notes |
| --- | --- | --- |
| In-order, Pre-order, Post-order | The visit order | Recursive. The recursion path is shown beside the drawing |
| Level order | The visit order | Queue-based breadth-first. The queue is shown |
| BST search | Found or not, and the number of comparisons | Iterative |
| BST insert | Size and height of the tree built from the values | Inserts all values in the order written, without rebalancing |
| BST delete | In-order list after the delete | Leaf, one child, or two children (copy in the in-order successor, then delete it) |
| AVL insert | Size, height and number of rotations | Inserts all values, rebalancing on the way back up. Shows height and balance under each node |

Input: up to 12 whole numbers from -99 to 99 in insert order, no duplicates. Search and delete also take a value. Examples: textbook tree, sorted values, several rotations, double rotation, one value, empty tree.

Textbook tree 8 3 10 1 6 14 4 7 13: in-order 1 3 4 6 7 8 10 13 14, pre-order 8 3 1 6 4 7 10 14 13, post-order 1 4 7 6 3 13 14 10 8, level order 8 3 10 1 6 14 4 7 13. Inserting 10 20 30 40 50 25 into an AVL tree needs 4 rotations and ends with pre-order 30 20 10 25 40 50.

## Conventions
- For every algorithm except AVL insert, the tree is built by plain insertion. The order of the values decides the shape.
- AVL heights count nodes (a leaf is 1). Balance is height(left) - height(right). A node with balance outside -1 to 1 is drawn orange before it is rotated.
- The recursive algorithms are traced as recursive functions, so the step order is the real call order. Null children also take a step.
- Delete with two children copies the successor's value into the node (the node keeps its place), then removes the successor.

## Files
`solver.ts` (parser, `traceTree`, eight listings), `TreesPage.tsx`, `TreeView.tsx`, tests: `solver.test.ts` (32, compared with iterative traversals, a parent-pointer delete and a parent-pointer AVL on random trees), `page.test.tsx` (12), `TreeView.test.tsx` (7), `tests/e2e/data-structures.spec.ts`.
