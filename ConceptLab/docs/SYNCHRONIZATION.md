# Synchronization page

Route `/algorithms/synchronization`. You write a **schedule**: the order in which threads run, one instruction per step (`P*5` repeats a step five times; threads are `P` and `C`, or philosopher numbers).

- **Semaphores**: `wait` on a semaphore with value 0 blocks the thread and puts it in that semaphore's queue. `signal` wakes the first waiter (it takes the unit directly) or adds 1 if nobody waits. A schedule step given to a blocked thread does nothing and says so.
- **Producer and consumer**: buffer of 1 to 5 slots with `empty`, `full` and `mutex`. The buffer, the three semaphore values and who is waiting are shown.
- **Dining philosophers (deadlock)**: 3 to 5 philosophers, each takes the left fork then the right. The run stops as soon as every thread is blocked and reports a deadlock.
- **Dining philosophers (ordered forks)**: the lower-numbered fork is always taken first, so the circle of waiting cannot form.

Limits: 80 steps per schedule. The program is one fixed loop per thread; there are no timers, no preemption inside an instruction, and only one producer and one consumer.
