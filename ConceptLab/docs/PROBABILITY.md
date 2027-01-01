# Probability page

> **0.19.0 (update):** every Probability view (Bayes, joint tables, expected value) now ends with a "Frequency tree (100,000 people)" step showing the same problem as counts of people. Counting (nPr, nCr) has no tree. Below is the standalone tree view.
>
> **0.19.0:** a fifth view, **Frequency tree (100,000 people)**. Type the tree as indented lines, for example `Disease 0.01` then, indented by two spaces, `Positive 0.95` and `Negative 0.05`. Probabilities under one parent must add to 1 (0.25, 25% and 1/4 all work). Each branch count is parent count × probability. "Find" and "Given" are labels; the answer is (people whose path contains every Find and Given label) ÷ (people whose path contains every Given label). With Given empty it is the joint probability. Limits: 3 levels, 30 branches, 16 final branches, population 100 to 1,000,000,000.


Route `/algorithms/probability` (group **Statistics**).

- **Counting**: factorial, permutations nPr, combinations nCr, arrangements with repetition nʳ, and combinations with repetition. Exact integers (BigInt), n from 0 to 20.
- **Bayes' rule**: prior, sensitivity and false-positive rate give P(evidence) and the posterior, with a natural-frequency picture.
- **Joint tables**: a 2–4 by 2–4 table of counts gives marginals, conditionals and an independence check (largest gap between P(A,B) and P(A)P(B)).
- **Expected value**: values and probabilities (adding to 1) give E[X], Var(X) and SD.

C++ listings: `factorial`, `permutations`, `combinations`, `withRepetition` use unsigned 64-bit integers, so `n^r` past 2^64 overflows in the listing (the page itself is exact). Cross-checked against the solver.
