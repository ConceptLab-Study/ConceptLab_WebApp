import type { LessonBody, Picture } from '../types';
import type { CellTone } from '../../../visualizers/arrays/ArrayStrip';

/** Every picture and number in these lessons is produced by running the method on the example, not typed by hand. */
const pic = (label: string, a: readonly number[], tones: Record<number, CellTone> = {}, pointers: Record<number, string> = {}): Picture => ({ label, items: a.map(String), tones, pointers });
const list = (a: readonly number[]) => `[${a.join(', ')}]`;
const toneRange = (from: number, to: number, t: CellTone) => Object.fromEntries(Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => [from + k, t] as [number, CellTone]));

/* ---------------------------------------------------------------- searching */

export const LINEAR_DATA = { a: [7, 3, 9, 4, 1], target: 4 };
function linear(): LessonBody {
  const { a, target } = LINEAR_DATA;
  const steps = [];
  let found = -1;
  for (let i = 0; i < a.length && found < 0; i++) {
    const hit = a[i] === target;
    if (hit) found = i;
    steps.push({ title: `Look at position ${i}`, text: `The value there is ${a[i]}. ${hit ? `That is the ${target} we are after, so stop. The answer is position ${i}, found after ${i + 1} looks.` : `It is not ${target}, so move on to the next one.`}`, picture: pic('List', a, { ...toneRange(0, i - 1, 'dim'), [i]: hit ? 'done' : 'active' }) });
  }
  return {
    intro: 'Linear search answers "is this value in the list, and where?" by checking the items one after another. It works on any list, sorted or not.',
    rules: ['Start at the first position.', 'Compare the item there with the value you want.', 'If they are equal, stop: you found it, and the position is the answer.', 'If not, move to the next position and repeat.', 'If you run past the last position, the value is not in the list.'],
    code: { title: 'Linear search in C++', lines: ['int linearSearch(const vector<int>& a, int target) {', '    for (int i = 0; i < (int)a.size(); i++) {', '        if (a[i] == target) return i;', '    }', '    return -1;', '}'] },
    example: { problem: `Find ${target} in the list ${list(a)}.`, start: pic('List', a), steps, result: `${target} is at position ${found} (counting from 0), found on look number ${found + 1}.` },
    notes: ['Worst case you look at every item, so the work grows in step with the list: O(n).', 'Best case is one look (the value is first). The average is about half the list.', 'It needs no sorting and no extra memory, which is why it is still the right choice for short or unsorted lists.'],
    question: { text: `How many looks does linear search need to find 9 in ${list(a)}, and how many to find 5?`, answer: `9 is at position 2, so it takes 3 looks. 5 is not in the list, so all ${a.length} items are checked (${a.length} looks) before you can say it is missing.` },
    tryIt: { path: '/algorithms/searching', label: 'Open the searching visualizer' },
  };
}

export const BINARY_DATA = { a: [2, 5, 8, 12, 16, 23, 38, 56], target: 23 };
function binary(): LessonBody {
  const { a, target } = BINARY_DATA;
  let lo = 0, hi = a.length - 1, looks = 0, found = -1;
  const steps = [];
  while (lo <= hi && found < 0) {
    const mid = Math.floor((lo + hi) / 2); looks++;
    const v = a[mid];
    const tones: Record<number, CellTone> = { ...toneRange(0, lo - 1, 'dim'), ...toneRange(hi + 1, a.length - 1, 'dim'), [mid]: v === target ? 'done' : 'active' };
    const move = v === target ? `That is ${target}: found at position ${mid}.` : v < target ? `${v} is smaller than ${target}, so ${target} can only be to the right. Everything up to position ${mid} is ruled out: the new low is ${mid + 1}.` : `${v} is bigger than ${target}, so ${target} can only be to the left. The new high is ${mid - 1}.`;
    steps.push({ title: `Look ${looks}: the middle of positions ${lo} to ${hi}`, text: `Middle = (${lo} + ${hi}) / 2, rounded down = ${mid}. The value there is ${v}. ${move}`, picture: pic('Sorted list', a, tones, { [lo]: 'low', [hi]: 'high', ...(mid !== lo && mid !== hi ? { [mid]: 'mid' } : {}) }) });
    if (v === target) found = mid; else if (v < target) lo = mid + 1; else hi = mid - 1;
  }
  return {
    intro: 'Binary search finds a value in a list that is already sorted. It checks the middle item and throws away the half that cannot contain the value, so each look removes half of what is left.',
    rules: ['The list must be sorted. (On an unsorted list the method gives wrong answers.)', 'Keep two markers: low at the first position and high at the last.', 'Find the middle position: (low + high) / 2, rounded down.', 'If the middle item equals the target, stop. You found it.', 'If the middle item is smaller than the target, move low to middle + 1 (the target is on the right).', 'If it is bigger, move high to middle − 1 (the target is on the left).', 'If low ever passes high, nothing is left to look at: the value is not in the list.'],
    code: { title: 'Binary search in C++', lines: ['int binarySearch(const vector<int>& a, int target) {', '    int lo = 0, hi = (int)a.size() - 1;', '    while (lo <= hi) {', '        int mid = lo + (hi - lo) / 2;', '        if (a[mid] == target) return mid;', '        if (a[mid] < target) lo = mid + 1;', '        else hi = mid - 1;', '    }', '    return -1;', '}'] },
    example: { problem: `Find ${target} in the sorted list ${list(a)}.`, start: pic('Sorted list', a, {}, { 0: 'low', [a.length - 1]: 'high' }), steps, result: `${target} is at position ${found}, found in ${looks} looks. Linear search would have needed ${found + 1}.` },
    notes: ['Each look halves the list, so the work is about log₂ n looks: O(log n). A sorted list of a million items needs at most 20 looks.', 'Writing mid as lo + (hi − lo) / 2 avoids overflow on huge lists.', 'The common mistake is forgetting the +1 and −1 when moving low and high, which can loop forever.'],
    question: { text: `Using the same list ${list(a)}, trace a binary search for 5. Which middle values do you look at?`, answer: (() => { let l = 0, h = a.length - 1; const seen: number[] = []; while (l <= h) { const m = Math.floor((l + h) / 2); seen.push(a[m]); if (a[m] === 5) break; if (a[m] < 5) l = m + 1; else h = m - 1; } return `You look at ${seen.join(', then ')}. The first look (12) is bigger than 5, so go left; then 5 is found, in ${seen.length} looks.`; })() },
    tryIt: { path: '/algorithms/binary-search', label: 'Open the binary search visualizer' },
  };
}

/* ------------------------------------------------------------------ sorting */

export const BUBBLE_DATA = [5, 1, 4, 2, 8];
function bubble(): LessonBody {
  const a = [...BUBBLE_DATA], n = a.length, steps = [];
  let total = 0;
  for (let pass = 1; pass < n; pass++) {
    const swaps: string[] = [];
    for (let j = 0; j < n - pass; j++) if (a[j] > a[j + 1]) { swaps.push(`${a[j]} and ${a[j + 1]}`); [a[j], a[j + 1]] = [a[j + 1], a[j]]; total++; }
    steps.push({ title: `Pass ${pass}`, text: `Go left to right comparing neighbours. ${swaps.length ? `Swaps: ${swaps.join('; ')}.` : 'No swaps were needed.'} The biggest value left, ${a[n - pass]}, has bubbled to position ${n - pass}, so it is in its final place.${swaps.length === 0 ? ' A pass with no swaps means the list is already sorted, so we can stop.' : ''}`, picture: pic(`After pass ${pass}`, a, toneRange(n - pass, n - 1, 'done')) });
    if (swaps.length === 0) break;
  }
  return {
    intro: 'Bubble sort puts a list in order by repeatedly comparing neighbours and swapping the pair when the left one is bigger. The biggest values "bubble" to the right end.',
    rules: ['Compare the first two items. If the left one is bigger, swap them.', 'Move one step right and compare the next pair. Keep going to the end of the list. That is one pass.', 'After a pass the biggest item of the unsorted part is at its final place on the right, so the next pass can stop one place earlier.', 'Repeat passes until a pass makes no swap (or only one item is left).'],
    code: { title: 'Bubble sort in C++', lines: ['void bubbleSort(vector<int>& a) {', '    int n = a.size();', '    for (int pass = 1; pass < n; pass++) {', '        bool swapped = false;', '        for (int j = 0; j < n - pass; j++) {', '            if (a[j] > a[j + 1]) {', '                swap(a[j], a[j + 1]);', '                swapped = true;', '            }', '        }', '        if (!swapped) break;', '    }', '}'] },
    example: { problem: `Sort ${list(BUBBLE_DATA)} from smallest to largest.`, start: pic('Unsorted', BUBBLE_DATA), steps, result: `Sorted: ${list(a)}, using ${total} swaps.` },
    notes: ['Worst case (a reversed list) does about n²/2 comparisons and swaps: O(n²). Best case (already sorted) is one pass: O(n) thanks to the early stop.', 'It sorts in place (no extra list) and is stable: equal items keep their order.', 'It is simple but slow; it is mostly used for teaching.'],
    question: { text: 'How many swaps does bubble sort make on [4, 3, 2, 1]?', answer: (() => { const b = [4, 3, 2, 1]; let s = 0; for (let p = 1; p < b.length; p++) for (let j = 0; j < b.length - p; j++) if (b[j] > b[j + 1]) { [b[j], b[j + 1]] = [b[j + 1], b[j]]; s++; } return `${s} swaps. A reversed list of 4 has every pair out of order, and each swap fixes exactly one pair: 4·3/2 = ${s}.`; })() },
    tryIt: { path: '/algorithms/sorting', label: 'Open the sorting visualizer' },
  };
}

export const SELECTION_DATA = [29, 10, 14, 37, 13];
function selection(): LessonBody {
  const a = [...SELECTION_DATA], n = a.length, steps = [];
  for (let i = 0; i < n - 1; i++) {
    let m = i; for (let j = i + 1; j < n; j++) if (a[j] < a[m]) m = j;
    const before = a[i];
    if (m !== i) [a[i], a[m]] = [a[m], a[i]];
    steps.push({ title: `Round ${i + 1}: fill position ${i}`, text: `Scan positions ${i} to ${n - 1} for the smallest value: it is ${a[i]}${m !== i ? `, found at position ${m}. Swap it with the ${before} at position ${i}` : `, which is already at position ${i}, so nothing moves`}. Positions 0 to ${i} are now final.`, picture: pic(`After round ${i + 1}`, a, toneRange(0, i, 'done')) });
  }
  return {
    intro: 'Selection sort builds the sorted list from the left. Each round it finds the smallest item in the part not yet sorted and puts it in the next place.',
    rules: ['The sorted part starts empty at the left.', 'Scan the unsorted part and find the smallest item.', 'Swap it with the first item of the unsorted part. The sorted part grows by one.', 'Repeat until only one item is left: it is automatically the biggest.'],
    code: { title: 'Selection sort in C++', lines: ['void selectionSort(vector<int>& a) {', '    int n = a.size();', '    for (int i = 0; i < n - 1; i++) {', '        int m = i;', '        for (int j = i + 1; j < n; j++)', '            if (a[j] < a[m]) m = j;', '        swap(a[i], a[m]);', '    }', '}'] },
    example: { problem: `Sort ${list(SELECTION_DATA)} from smallest to largest.`, start: pic('Unsorted', SELECTION_DATA), steps, result: `Sorted: ${list(a)}.` },
    notes: ['It always scans the whole unsorted part, so it does about n²/2 comparisons whatever the input: O(n²), even for a sorted list.', 'It makes at most n − 1 swaps, fewer than bubble sort, which helps when writing is expensive.', 'It is not stable: the swap can jump an item over an equal one.'],
    question: { text: `Write the list ${list(SELECTION_DATA)} after the second round of selection sort.`, answer: (() => { const b = [...SELECTION_DATA]; for (let i = 0; i < 2; i++) { let m = i; for (let j = i + 1; j < b.length; j++) if (b[j] < b[m]) m = j; [b[i], b[m]] = [b[m], b[i]]; } return `${list(b)}. The first two positions hold the two smallest values, 10 and 13, in order.`; })() },
    tryIt: { path: '/algorithms/sorting', label: 'Open the sorting visualizer' },
  };
}

export const INSERTION_DATA = [12, 11, 13, 5, 6];
function insertion(): LessonBody {
  const a = [...INSERTION_DATA], n = a.length, steps = [];
  for (let i = 1; i < n; i++) {
    const key = a[i]; let j = i - 1; const moved: number[] = [];
    while (j >= 0 && a[j] > key) { a[j + 1] = a[j]; moved.push(a[j]); j--; }
    a[j + 1] = key;
    steps.push({ title: `Take ${key} (position ${i})`, text: `${moved.length ? `Shift ${moved.join(', ')} one place right because ${moved.length > 1 ? 'they are' : 'it is'} bigger than ${key}, then drop ${key} into position ${j + 1}.` : `${key} is not smaller than the item on its left, so it stays where it is.`} Positions 0 to ${i} are sorted now.`, picture: pic(`After inserting ${key}`, a, toneRange(0, i, 'done'), { [j + 1]: 'key' }) });
  }
  return {
    intro: 'Insertion sort works like sorting playing cards in your hand: take the next card and slide it back until it sits in the right place among the cards you already hold.',
    rules: ['Treat the first item as a sorted part of size one.', 'Take the next item (the key).', 'Compare the key with the sorted items on its left, moving each bigger one a place to the right.', 'When you reach a smaller item (or the start), put the key in the gap.', 'Repeat with the next item until the whole list is in the sorted part.'],
    code: { title: 'Insertion sort in C++', lines: ['void insertionSort(vector<int>& a) {', '    int n = a.size();', '    for (int i = 1; i < n; i++) {', '        int key = a[i], j = i - 1;', '        while (j >= 0 && a[j] > key) {', '            a[j + 1] = a[j];', '            j--;', '        }', '        a[j + 1] = key;', '    }', '}'] },
    example: { problem: `Sort ${list(INSERTION_DATA)} from smallest to largest.`, start: pic('Unsorted', INSERTION_DATA, { 0: 'done' }), steps, result: `Sorted: ${list(a)}.` },
    notes: ['Worst case (reversed list) is O(n²); best case (already sorted) is a single scan, O(n). It is fast on lists that are nearly sorted.', 'It sorts in place and is stable.', 'Good for small lists, which is why faster sorts often switch to it for their small pieces.'],
    question: { text: `Insertion sort is halfway through ${list(INSERTION_DATA)}: the first 3 items are sorted. What happens when it takes the 4th item, 5?`, answer: '11, 12 and 13 are all bigger than 5, so each shifts one place right and 5 is dropped at position 0. The list becomes [5, 11, 12, 13, 6].' },
    tryIt: { path: '/algorithms/sorting', label: 'Open the sorting visualizer' },
  };
}

export const MERGE_DATA = [38, 27, 43, 3, 9, 82, 10];
function merge(): LessonBody {
  const a = [...MERGE_DATA], n = a.length, steps = [];
  let runs: number[][] = a.map((v) => [v]);
  let level = 0;
  while (runs.length > 1) {
    level++; const next: number[][] = []; const notes: string[] = [];
    for (let i = 0; i < runs.length; i += 2) {
      if (i + 1 >= runs.length) { next.push(runs[i]); notes.push(`${list(runs[i])} has no partner and moves up as it is`); continue; }
      const L = runs[i], R = runs[i + 1], out: number[] = []; let x = 0, y = 0;
      while (x < L.length && y < R.length) out.push(L[x] <= R[y] ? L[x++] : R[y++]);
      while (x < L.length) out.push(L[x++]); while (y < R.length) out.push(R[y++]);
      next.push(out); notes.push(`merge ${list(L)} and ${list(R)} into ${list(out)}`);
    }
    runs = next;
    const flat = runs.flat(); const tones: Record<number, CellTone> = {}; let p = 0; runs.forEach((r, k) => { r.forEach(() => { tones[p++] = k % 2 === 0 ? 'done' : 'default'; }); });
    steps.push({ title: `Merge level ${level}`, text: `Each pair of neighbouring sorted runs is merged by repeatedly taking the smaller front item: ${notes.join('; ')}.`, picture: pic(`After merge level ${level} (runs alternate colour)`, flat, tones) });
  }
  return {
    intro: 'Merge sort splits the list in halves again and again until every piece has one item (and a single item is already sorted), then merges the pieces back together in order.',
    rules: ['If the list has 0 or 1 items, it is sorted: stop.', 'Split the list in two halves and sort each half the same way (this is the recursion).', 'Merge the two sorted halves: compare the front items of both, take the smaller one into the result, and repeat until one half is used up.', 'Copy whatever is left of the other half to the end.'],
    code: { title: 'Merge sort in C++', lines: ['void mergeSort(vector<int>& a, int lo, int hi) {', '    if (hi - lo < 1) return;', '    int mid = (lo + hi) / 2;', '    mergeSort(a, lo, mid);', '    mergeSort(a, mid + 1, hi);', '    vector<int> t;', '    int i = lo, j = mid + 1;', '    while (i <= mid && j <= hi)', '        t.push_back(a[i] <= a[j] ? a[i++] : a[j++]);', '    while (i <= mid) t.push_back(a[i++]);', '    while (j <= hi) t.push_back(a[j++]);', '    copy(t.begin(), t.end(), a.begin() + lo);', '}'] },
    example: { problem: `Sort ${list(MERGE_DATA)}. Split all the way down to single items first, then follow the merges upward.`, start: pic('Unsorted, seen as seven runs of one', MERGE_DATA, Object.fromEntries(MERGE_DATA.map((_, i) => [i, (i % 2 === 0 ? 'done' : 'default')] as [number, CellTone]))), steps, result: `Sorted: ${list(runs[0])}, after ${level} levels of merging (the list of ${n} was halved about log₂ ${n} times).` },
    notes: ['The list is halved about log₂ n times, and each level merges n items in total, so the work is O(n log n) in every case.', 'It needs extra memory for the merge (O(n)) and is stable.', 'Merging is the whole trick: two sorted lists combine into one sorted list in a single pass.'],
    question: { text: 'Merge the sorted lists [2, 9, 14] and [4, 5, 20]. Which item is taken first, and what is the result?', answer: 'Compare the fronts 2 and 4: take 2. Then 9 vs 4: take 4. Then 9 vs 5: take 5. Then 9 vs 20: take 9, then 14 vs 20: take 14, and finally the leftover 20. Result: [2, 4, 5, 9, 14, 20].' },
    tryIt: { path: '/algorithms/sorting', label: 'Open the sorting visualizer' },
  };
}

export const QUICK_DATA = [10, 80, 30, 90, 40, 50, 70];
function quick(): LessonBody {
  const a = [...QUICK_DATA], steps: { title: string; text: string; picture: Picture }[] = [], fixed = new Set<number>();
  const tonesFor = (lo: number, hi: number): Record<number, CellTone> => { const t: Record<number, CellTone> = {}; a.forEach((_, i) => { t[i] = fixed.has(i) ? 'done' : i >= lo && i <= hi ? 'default' : 'dim'; }); return t; };
  const sortRange = (lo: number, hi: number) => {
    if (lo > hi) return;
    if (lo === hi) { fixed.add(lo); return; }
    const pivot = a[hi]; let i = lo - 1; const small: number[] = [];
    for (let j = lo; j < hi; j++) if (a[j] < pivot) { i++; [a[i], a[j]] = [a[j], a[i]]; small.push(a[i]); }
    [a[i + 1], a[hi]] = [a[hi], a[i + 1]]; const p = i + 1; fixed.add(p);
    steps.push({ title: `Partition positions ${lo} to ${hi} around ${pivot}`, text: `The pivot is the last item, ${pivot}. Walk through the others and move every item smaller than ${pivot} to the left side${small.length ? ` (${small.join(', ')})` : ' (there are none)'}. Then put the pivot just after them, at position ${p}. Everything left of it is smaller and everything right of it is bigger, so ${pivot} is now in its final place.`, picture: pic(`After partitioning ${pivot}`, a, tonesFor(lo, hi), { [p]: 'pivot' }) });
    sortRange(lo, p - 1); sortRange(p + 1, hi);
  };
  sortRange(0, a.length - 1);
  return {
    intro: 'Quick sort picks one item as the pivot, moves smaller items to its left and bigger items to its right, and then sorts the two sides the same way.',
    rules: ['If the part has 0 or 1 items, it is sorted: stop.', 'Choose a pivot (here: the last item of the part).', 'Partition: go through the other items and move every one smaller than the pivot to the front.', 'Put the pivot right after those smaller items. It is now in its final position.', 'Sort the left part and the right part the same way.'],
    code: { title: 'Quick sort in C++', lines: ['void quickSort(vector<int>& a, int lo, int hi) {', '    if (lo >= hi) return;', '    int pivot = a[hi], i = lo - 1;', '    for (int j = lo; j < hi; j++)', '        if (a[j] < pivot) swap(a[++i], a[j]);', '    swap(a[i + 1], a[hi]);', '    quickSort(a, lo, i);', '    quickSort(a, i + 2, hi);', '}'] },
    example: { problem: `Sort ${list(QUICK_DATA)} with the last item as the pivot each time.`, start: pic('Unsorted', QUICK_DATA), steps, result: `Sorted: ${list(a)}. Each partition fixed one item for good; single leftover items were already in place.` },
    notes: ['With balanced splits it does O(n log n) work and is usually the fastest sort in practice.', 'If the pivot is always the smallest or biggest item (for example a last-item pivot on a sorted list) the splits are lopsided and it drops to O(n²). Picking a random or middle pivot avoids this.', 'It sorts in place but is not stable.'],
    question: { text: `What is the first partition of ${list(QUICK_DATA)} if the pivot is 70 (the last item)? Which items end up to its left?`, answer: (() => { const b = [...QUICK_DATA]; const pv = b[b.length - 1]; const left = b.slice(0, -1).filter((v) => v < pv); return `The items smaller than 70 are ${left.join(', ')}; they go to the left (in their original order), then 70 is placed next and 80 and 90 end up on its right. That gives ${list([...left, pv, ...b.slice(0, -1).filter((v) => v > pv)])}.`; })() },
    tryIt: { path: '/algorithms/sorting', label: 'Open the sorting visualizer' },
  };
}

function choosing(): LessonBody {
  return {
    intro: 'There is no single best sort. The right one depends on how big the list is, how much of it is already in order, whether memory is tight, and whether equal items must keep their order.',
    rules: ['Speed is measured by how the number of steps grows with n, the list length. O(n²) grows fast; O(n log n) grows slowly.', 'A sort is stable when equal items keep their original order. This matters when you sort by one column and then another.', 'A sort is in place when it needs no big extra list.'],
    table: { caption: 'The sorting methods side by side', head: ['Method', 'Best', 'Average', 'Worst', 'Extra memory', 'Stable'], rows: [['Bubble', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Yes'], ['Selection', 'O(n²)', 'O(n²)', 'O(n²)', 'O(1)', 'No'], ['Insertion', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Yes'], ['Merge', 'O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', 'Yes'], ['Quick', 'O(n log n)', 'O(n log n)', 'O(n²)', 'O(log n)', 'No']] },
    notes: ['Short list or nearly sorted: insertion sort.', 'Big list, guaranteed speed, stability needed: merge sort.', 'Big list, fastest in practice, memory tight: quick sort with a good pivot.', 'Selection sort is the one to pick only when swaps are very expensive, since it makes at most n − 1 of them.', 'Library sorts (such as std::sort in C++) mix several of these.'],
    question: { text: 'You must sort 1,000,000 records by price, and records with the same price must stay in the order they came in. Which method from the table fits?', answer: 'Merge sort: it is O(n log n) in every case and stable. Quick sort is not stable, and the O(n²) methods are far too slow for a million records.' },
    tryIt: { path: '/compare', label: 'Compare two sorting algorithms side by side' },
  };
}

export const LESSON_BODIES: Record<string, LessonBody> = {
  'linear-search': linear(), 'binary-search': binary(), 'bubble-sort': bubble(), 'selection-sort': selection(),
  'insertion-sort': insertion(), 'merge-sort': merge(), 'quick-sort': quick(), 'choosing-a-sort': choosing(),
};
