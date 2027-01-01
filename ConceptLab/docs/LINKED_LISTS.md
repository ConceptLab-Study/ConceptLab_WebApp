# Linked lists

Page: `/algorithms/linked-lists`. Code: `src/modules/algorithms/linked-lists/`. Drawing: `src/visualizers/lists/ListView.tsx`.

| Algorithm | Answer | Notes |
| --- | --- | --- |
| Insert | The list after inserting a value at a position | New node is linked forward first, then the node before it is pointed at it |
| Delete | The list without the first node holding the value | The head is a special case; the removed node is drawn faded |
| Reverse | The reversed list | `prev`, `cur`, `next`; each arrow is turned round in place |
| Middle | The middle node | Slow and fast pointers. For an even length this is the second of the two middle nodes |
| Cycle detection | Whether the list loops, and where the loop starts | Floyd's tortoise and hare, then a second phase from the head |
| Merge sorted lists | The merged list | Relinks the nodes of two ascending lists; ties are taken from the first list |

Input: a list of up to 10 whole numbers from -99 to 99 (merge: two ascending lists of up to 8). Insert also takes a value and a position (0 to the length). Delete takes a value. Cycle detection takes the position the last node points back to (empty means no cycle). Six examples.

Every node has a fixed id and a real `next` pointer in each recorded step, so the picture shows the arrows being rewired exactly as the C++ does it. Named pointers (`head`, `cur`, `slow`, `fast`, `prev`, `next`, `a`, `b`, `tail`) are drawn above their node and listed in a table beside the drawing.

Example: 3 7 1 9, insert 5 at position 2 gives 3 → 7 → 5 → 1 → 9. 3 2 0 -4 8 with the last node pointing back to position 1 has a cycle that starts at the node holding 2.

## Conventions
- Positions start at 0. Singly linked lists only.
- Switching to Merge replaces a list that is not ascending with a sorted one instead of showing an error.
- The listings use `new` and `delete` for nodes and do not free the rest of a list.

## Files
`solver.ts` (parser, `traceList`, six listings), `LinkedListsPage.tsx`, `ListView.tsx`, tests: `solver.test.ts` (31, compared with array operations, a visited-set walk and a stable sort on random lists), `page.test.tsx` (10), `ListView.test.tsx` (8), `tests/e2e/data-structures.spec.ts`.
