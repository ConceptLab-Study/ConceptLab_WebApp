# String matching (KMP, Rabin-Karp)

Page: `/algorithms/string-matching`. Code: `src/modules/algorithms/string-matching/`.

| Algorithm | Idea | Time |
| --- | --- | --- |
| KMP | Build the `lps` table (longest proper prefix that is also a suffix) for the pattern, then never move backwards in the text | O(n + m) |
| Rabin-Karp | Compare a rolling hash of each window to the pattern's hash, and check characters only when the hashes match (base 256, modulus 101) | O(n + m) average, O(nm) worst |

Both return every match position. Rabin-Karp's trace shows a **spurious hit** (equal hash, different text) with the example "AHT BAT CAT" / "CAT".

## Files

`solver.ts` (`traceKmp`, `traceRabinKarp`, `findAll` as an independent reference, listings), `StringMatchingPage.tsx` (uses the new `AlignedRows` visualizer so the text, pattern and `lps` table line up column by column), `__tests__/solver.test.ts`.

## Tests

Both algorithms are compared with `findAll` on random strings over small alphabets. Specific tests cover the `lps` table, overlapping matches ("AAAA"/"AA"), a pattern as long as the text, and the spurious hit.

## Limits

Text up to 60 characters, pattern up to 20, printable ASCII only (no accents or emoji). A pattern longer than the text is allowed and simply never matches. Rabin-Karp uses fixed constants (256, 101), so the number of spurious hits is higher than a real implementation would have; that is deliberate so students can see one.
