# Disk scheduling

Page: `/algorithms/disk-scheduling`. Code: `src/modules/algorithms/disk-scheduling/`.

| Algorithm | Rule |
| --- | --- |
| FCFS | In arrival order |
| SSTF | Always the nearest request |
| SCAN | Sweep one way **to the disk end**, then reverse |
| C-SCAN | Sweep one way to the end, jump to the other end, sweep the same way again |
| LOOK | Like SCAN but turn at the last request |
| C-LOOK | Like C-SCAN but jump from the last request to the first on the other side |

Input: request queue (up to 20 cylinders), starting head position, disk size (2 to 1000), a direction, and a switch for whether the C-SCAN/C-LOOK return jump counts in the total (default: yes). `HeadPath` draws the head's movement (time runs downwards, jumps are dashed, waiting requests are ticks on the top axis).

Textbook queue 98 183 37 122 14 124 65 67, head 53, 200 cylinders: FCFS 640, SSTF 236, SCAN 331 (up) or 236 (down), C-SCAN 382 (183 without the jump), LOOK 299 (up), C-LOOK 322 (153 without the jump).

## Conventions (textbooks disagree, so the page states them)

- SCAN and C-SCAN always travel to the end of the disk, even if no request is on the other side.
- The reverse or jump happens only when requests remain.
- A request at the head position is served first at distance 0.

## Files

`solver.ts` (`parseRequests`, `traceDisk`, six listings), `DiskSchedulingPage.tsx`, `__tests__/solver.test.ts` (22 tests, with an independent distance calculation on 2,400 random cases).
