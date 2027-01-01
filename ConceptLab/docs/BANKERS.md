# Banker's algorithm page

Route `/algorithms/bankers`. Up to 5 processes and 3 resource types (A, B, C), numbers 0–20. Need = Max − Allocation.

- **Safety check**: Work starts as Available. A pass visits processes in order; each unfinished process whose Need fits in Work runs, returns its Allocation and the pass continues with the next process. If a whole pass finishes nobody, the state is unsafe. (This is the same loop as the C++ listing; a variant that restarts from P0 after every finish can list a different, equally valid safe order.)
- **Resource request**: Request ≤ Need (else error), Request ≤ Available (else wait), then pretend to grant it, run the safety check, and either grant or roll back.

The table highlights the process being tried and the resources that are short.
