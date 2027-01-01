# Memory allocation (First, Best, Worst Fit)

Page: `/algorithms/memory-allocation`. Code: `src/modules/algorithms/memory-allocation/`.

| Strategy | Chooses |
| --- | --- |
| First Fit | The first block with enough free space |
| Best Fit | The block that leaves the smallest leftover |
| Worst Fit | The block that leaves the largest leftover |

Processes are placed in the order given. A block that has space left can take later processes (blocks **split**). Ties go to the block listed first. `MemoryBlocks` draws each block as a bar of coloured allocations and the free space, with the block being checked and the best candidate outlined.

Textbook example (blocks 100 500 200 300 600; processes 212 417 112 426): First Fit places P1, P2, P3 in blocks 2, 5, 2 and cannot place P4; Best Fit places all four (blocks 4, 2, 3, 5); Worst Fit cannot place P4.

## Files

`solver.ts` (`parseSizes`, `traceAllocation`, listings), `MemoryAllocationPage.tsx`, `__tests__/solver.test.ts` (18 tests against an independent version on 1,500 random cases).

## Limits

Up to 10 blocks and 10 processes, sizes 1 to 9999. Only the splitting model: no internal fragmentation (fixed partitions), no compaction, no freeing of memory, no Next Fit.
