# Page replacement

Page: `/algorithms/page-replacement`. Code: `src/modules/algorithms/page-replacement/`.

| Policy | Evicts |
| --- | --- |
| FIFO | The page that has been in memory longest |
| LRU | The page used least recently (a hit counts as a use) |
| Optimal | The page whose next use is furthest away (or never). Needs the future, so it is only a yardstick |

Input: a page reference string (up to 30 pages numbered 0 to 99) and the number of frames (1 to 8). Each reference takes two steps: check, then hit or fault. `FrameTable` draws the frames after every reference with the Fault/Hit row and the page that was replaced.

Built-in examples: the textbook string (3 frames: FIFO 15, LRU 12, Optimal 9) and Belady's anomaly (FIFO: 9 faults with 3 frames, 10 with 4).

## Files

`solver.ts` (`parseReferences`, `tracePageReplacement`, listings), `PageReplacementPage.tsx`, `__tests__/solver.test.ts` (21 tests).

## Limits

Optimal ties (several pages never used again) go to the lowest frame. FIFO, LRU and Optimal only; no Clock or LFU. No dirty bits or page sizes.
