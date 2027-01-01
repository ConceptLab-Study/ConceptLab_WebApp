# Paging and segmentation page

Route `/algorithms/address-translation`.

- **Paging**: page size a power of 2 (2 to 1024), a page table of up to 8 entries (a frame 0 to 63, or `-` for a page that is not in memory), up to 10 addresses (0 to 9999). page = address ÷ size, offset = address mod size, physical = frame × size + offset. A page past the table or marked `-` is a page fault.
- **Paging with a TLB**: a FIFO TLB of 1 to 4 entries is checked first. A hit skips the page table. A miss reads the page table and stores the pair (the oldest entry leaves when full). A faulting page is never stored. The page shows hits, misses and the TLB contents.
- **Segmentation**: a table of up to 6 segments (base, limit) and references written `segment:offset`. Valid only if the segment exists and offset < limit (an offset equal to the limit is a fault). physical = base + offset.

Each address takes one to four steps, each tied to a line of the C++ function. `-1` in C++ is shown as "fault".
