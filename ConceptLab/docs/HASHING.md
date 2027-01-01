# Hashing page

Route `/algorithms/hashing`. Hash function: key mod m, with m from 3 to 11. Up to 20 operations (`insert 15, find 15, delete 15`), keys 0 to 999.

- **Chaining**: each bucket is a list. Insert appends (after checking for a duplicate), find and delete scan the list. The table never fills.
- **Linear probing**: slot i = (key mod m + i) mod m. Search stops at an empty slot.
- **Quadratic probing**: slot i = (key mod m + i²) mod m. It may fail to find a free slot even when one exists; the page says so.
- **Deleting** from an open table leaves a *deleted marker*. A search goes past it; an insert may reuse it.
- An insert first runs a search (to refuse duplicates), then looks for the first empty or deleted slot, exactly as the C++ listing does. A collision is counted when the key does not land in its home slot (open tables) or its bucket already holds keys (chaining).

Files: `solver.ts`, `HashingPage.tsx`, `visualizers/tables/HashTable.tsx`, tests in `__tests__/`.
