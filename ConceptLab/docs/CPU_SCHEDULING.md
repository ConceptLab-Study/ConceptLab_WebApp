# CPU scheduling

Page: `/algorithms/cpu-scheduling`. Code: `src/modules/algorithms/cpu-scheduling/`.

| Algorithm | Preemptive | Picks |
| --- | --- | --- |
| FCFS | No | The earliest arrival |
| SJF | No | The shortest burst among arrived processes |
| SRTF | Yes | The shortest remaining time, re-decided whenever a process arrives |
| Priority | No | The smallest priority number (1 is most urgent) |
| Round Robin | Yes | The front of the ready queue, for at most one quantum |

Input: one process per line, `arrival burst` (and `priority` for Priority). Processes are named P1, P2, ... in the order written. Ties go to the process written first. The answer is the average waiting, turnaround and response time; the page shows a Gantt chart (`GanttChart`), the ready queue, and a table of completion, turnaround and waiting per process.

Definitions: turnaround = completion − arrival; waiting = turnaround − burst; response = first run − arrival.

In Round Robin, processes that arrive during a turn join the queue **before** the interrupted process does.

## Files

`solver.ts` (`parseProcesses`, `traceSchedule`, listings and `LINES`), `CpuSchedulingPage.tsx`, `__tests__/solver.test.ts` (31 tests, with a unit-by-unit simulator as the reference).

## Tests

Textbook values (FCFS convoy 16, SJF 7, SRTF 6.5, Priority 8.2, Round Robin q=4 gives 30/7/10), 1,500 random process sets against the reference, and properties: the Gantt chart is contiguous, each process runs exactly its burst, nothing runs before it arrives, idle time is counted, SRTF is never worse than SJF.

## Limits

10 processes, arrival 0 to 50, burst 1 to 30, quantum 1 to 30. Context-switch time is zero. Priority numbers do not age. SRTF steps are one per event (a run until the next arrival or finish), while the C++ listing decrements one time unit at a time.
