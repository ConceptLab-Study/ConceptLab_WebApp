import type { ExecutionStep, ExecutionTrace } from '../../../engine/execution/types';

/**
 * Ten sorting algorithms. Pure TypeScript: each one really sorts a working copy of the list and
 * records a step at every comparison and every swap or write, so the trace is the algorithm itself.
 */
export const MAX_ITEMS = 100;

export type SortAlgorithmId = 'bubble' | 'selection' | 'insertion' | 'merge' | 'quick' | 'heap' | 'shell' | 'counting' | 'radix' | 'bucket';

export type PivotRule = 'last' | 'first' | 'middle' | 'median3' | 'random';
export const PIVOT_RULES: Record<PivotRule, string> = { last: 'Last item', first: 'First item', middle: 'Middle item', median3: 'Median of three', random: 'Random (repeatable)' };
export interface SortOptions { pivot?: PivotRule }

/** A small extra row under the bars, such as the counts of counting sort or the buckets of bucket sort. */
export interface Aux { title: string; cells: readonly string[] }

export interface SortState {
  /** The list as it stands after this step (a copy; earlier steps never change). */
  values: readonly number[];
  /** Indices being compared, swapped or written in this step. */
  active: readonly number[];
  /** Indices already finished. For insertion sort this is the sorted prefix; for the others, final places. */
  done: readonly number[];
  /** The part of the list the algorithm is working on right now, or null. */
  range: readonly [number, number] | null;
  /** Index of the pivot or current minimum, or null. */
  marked: number | null;
  markedLabel: 'pivot' | 'min' | null;
  /** Insertion sort: the value being inserted (it is out of the array while others shift). */
  held: number | null;
  /** Helper storage drawn under the list (counts, output, buckets), or null. */
  aux: Aux | null;
  comparisons: number;
  /** Swaps (bubble, selection, quick, heap) or writes into the list (insertion, merge). */
  moves: number;
  status: 'running' | 'done';
}

export type SortStep = ExecutionStep<SortState>;

export interface SortResult {
  sorted: number[];
  /** For each output position, where that value started. Used to check stability. */
  origin: number[];
  comparisons: number;
  moves: number;
}

type Range = readonly [number, number];
const rng = (lo: number, hi: number): Range | null => (lo <= hi ? [lo, hi] : null);

interface Extra {
  active?: readonly number[];
  range?: Range | null;
  marked?: number | null;
  label?: 'pivot' | 'min';
  held?: number | null;
  aux?: Aux | null;
}

class Recorder {
  a: number[];
  ids: number[];
  comparisons = 0;
  moves = 0;
  rand = 12345;
  done = new Set<number>();
  steps: SortStep[] = [];
  opts: SortOptions;

  constructor(values: readonly number[], opts: SortOptions = {}) {
    this.opts = opts;
    this.a = [...values];
    this.ids = values.map((_, i) => i);
  }

  snap(line: number | undefined, action: string, explanation: string, e: Extra = {}, status: 'running' | 'done' = 'running') {
    this.steps.push({
      line,
      action,
      explanation,
      state: {
        values: [...this.a],
        active: [...(e.active ?? [])],
        done: [...this.done].sort((x, y) => x - y),
        range: e.range ?? null,
        marked: e.marked ?? null,
        markedLabel: e.marked != null ? (e.label ?? null) : null,
        held: e.held ?? null,
        aux: e.aux ? { title: e.aux.title, cells: [...e.aux.cells] } : null,
        comparisons: this.comparisons,
        moves: this.moves,
        status,
      },
    });
  }

  swap(i: number, j: number) {
    if (i === j) return;
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    [this.ids[i], this.ids[j]] = [this.ids[j], this.ids[i]];
    this.moves++;
  }

  put(k: number, value: number, id: number) {
    this.a[k] = value;
    this.ids[k] = id;
    this.moves++;
  }
}

/* ---------------------------------------------------------------- bubble */

const BUBBLE = [
  "void bubbleSort(vector<int>& a) {",
  "    int n = a.size();",
  "    for (int i = 0; i < n - 1; i++) {",
  "        bool swapped = false;",
  "        for (int j = 0; j < n - 1 - i; j++) {",
  "            if (a[j] > a[j + 1]) {",
  "                swap(a[j], a[j + 1]);",
  "                swapped = true;",
  "            }",
  "        }",
  "        if (!swapped) break;",
  "    }",
  "}",
];

function bubble(r: Recorder) {
  const n = r.a.length;
  r.snap(1, 'Start', `Bubble sort compares neighbours and swaps them when they are in the wrong order. There are ${n} items.`);
  for (let i = 0; i <= n - 2; i++) {
    const last = n - 1 - i;
    let swapped = false;
    r.snap(4, `Pass ${i + 1}`, `Start pass ${i + 1}. Compare neighbouring pairs from index 0 up to index ${last}.`, { range: rng(0, last) });
    for (let j = 0; j < last; j++) {
      r.comparisons++;
      const out = r.a[j] > r.a[j + 1];
      r.snap(
        6,
        `Compare a[${j}] = ${r.a[j]} and a[${j + 1}] = ${r.a[j + 1]}`,
        out ? `${r.a[j]} is larger than ${r.a[j + 1]}, so they are in the wrong order.` : `${r.a[j]} is not larger than ${r.a[j + 1]}, so they are already in order.`,
        { active: [j, j + 1], range: rng(0, last) },
      );
      if (out) {
        const x = r.a[j];
        const y = r.a[j + 1];
        r.swap(j, j + 1);
        swapped = true;
        r.snap(7, `Swap ${x} and ${y}`, `Swap them so the larger value ${x} moves one place to the right.`, { active: [j, j + 1], range: rng(0, last) });
      }
    }
    r.done.add(last);
    if (!swapped) {
      for (let k = 0; k < last; k++) r.done.add(k);
      r.snap(11, 'No swaps in this pass', 'Nothing was out of order, so the whole list is sorted and the algorithm can stop early.');
      return;
    }
    r.snap(11, `Pass ${i + 1} finished`, `The largest remaining value has bubbled up to index ${last}, which is its final place.`, { range: rng(0, last - 1) });
  }
}

/* ------------------------------------------------------------- selection */

const SELECTION = [
  "void selectionSort(vector<int>& a) {",
  "    int n = a.size();",
  "    for (int i = 0; i < n - 1; i++) {",
  "        int minIdx = i;",
  "        for (int j = i + 1; j < n; j++) {",
  "            if (a[j] < a[minIdx])",
  "                minIdx = j;",
  "        }",
  "        if (minIdx != i) swap(a[i], a[minIdx]);",
  "    }",
  "}",
];

function selection(r: Recorder) {
  const n = r.a.length;
  r.snap(1, 'Start', `Selection sort finds the smallest remaining value and puts it next. There are ${n} items.`);
  for (let i = 0; i <= n - 2; i++) {
    let min = i;
    r.snap(4, `Pass ${i + 1}: assume a[${i}] = ${r.a[i]} is the smallest`, `Look through indices ${i} to ${n - 1} for the smallest value.`, { active: [i], marked: min, label: 'min', range: rng(i, n - 1) });
    for (let j = i + 1; j < n; j++) {
      r.comparisons++;
      const smaller = r.a[j] < r.a[min];
      r.snap(
        6,
        `Compare a[${j}] = ${r.a[j]} with the minimum ${r.a[min]}`,
        smaller ? `${r.a[j]} is smaller than ${r.a[min]}.` : `${r.a[j]} is not smaller than ${r.a[min]}, so the minimum stays.`,
        { active: [j], marked: min, label: 'min', range: rng(i, n - 1) },
      );
      if (smaller) {
        min = j;
        r.snap(7, `New minimum at index ${j}`, `Remember index ${j}, which holds ${r.a[j]}.`, { active: [j], marked: min, label: 'min', range: rng(i, n - 1) });
      }
    }
    if (min !== i) {
      const x = r.a[i];
      const y = r.a[min];
      r.swap(i, min);
      r.done.add(i);
      r.snap(9, `Swap a[${i}] = ${x} with a[${min}] = ${y}`, `${y} is the smallest of the rest, so it goes to index ${i}, its final place.`, { active: [i, min], range: rng(i + 1, n - 1) });
    } else {
      r.done.add(i);
      r.snap(9, `a[${i}] = ${r.a[i]} is already the smallest`, `No swap is needed. Index ${i} is its final place.`, { active: [i], range: rng(i + 1, n - 1) });
    }
  }
}

/* ------------------------------------------------------------- insertion */

const INSERTION = [
  "void insertionSort(vector<int>& a) {",
  "    for (int i = 1; i < (int)a.size(); i++) {",
  "        int key = a[i];",
  "        int j = i - 1;",
  "        while (j >= 0 && a[j] > key) {",
  "            a[j + 1] = a[j];",
  "            j--;",
  "        }",
  "        a[j + 1] = key;",
  "    }",
  "}",
];

function insertion(r: Recorder) {
  const n = r.a.length;
  if (n > 0) r.done.add(0);
  r.snap(1, 'Start', `Insertion sort grows a sorted part at the left. A single item (index 0) is already sorted. There are ${n} items.`, { range: n > 0 ? [0, 0] : null });
  for (let i = 1; i < n; i++) {
    const key = r.a[i];
    const keyId = r.ids[i];
    let j = i - 1;
    r.snap(3, `Pick up key = ${key}`, `Take a[${i}] = ${key} and find where it belongs in the sorted part (indices 0 to ${i - 1}).`, { active: [i], held: key, range: [0, i] });
    while (j >= 0) {
      r.comparisons++;
      const bigger = r.a[j] > key;
      r.snap(5, `Compare a[${j}] = ${r.a[j]} with key ${key}`, bigger ? `${r.a[j]} is larger than ${key}, so it must move right.` : `${r.a[j]} is not larger than ${key}, so the key belongs right after it.`, { active: [j], held: key, range: [0, i] });
      if (!bigger) break;
      r.put(j + 1, r.a[j], r.ids[j]);
      r.snap(6, `Shift a[${j}] one place right`, `Copy ${r.a[j + 1]} into index ${j + 1} to make room.`, { active: [j + 1], held: key, range: [0, i] });
      j--;
    }
    if (j + 1 !== i) r.put(j + 1, key, keyId);
    r.done.add(i);
    r.snap(9, `Insert ${key} at index ${j + 1}`, j + 1 === i ? `${key} is already in the right place, so nothing moves.` : `Drop the key into the gap. Indices 0 to ${i} are now sorted.`, { active: [j + 1], range: [0, i] });
  }
}

/* ----------------------------------------------------------------- merge */

const MERGE = [
  "void merge(vector<int>& a, int lo, int mid, int hi) {",
  "    vector<int> left(a.begin() + lo, a.begin() + mid + 1);",
  "    vector<int> right(a.begin() + mid + 1, a.begin() + hi + 1);",
  "    int i = 0, j = 0, k = lo;",
  "    while (i < (int)left.size() && j < (int)right.size())",
  "        a[k++] = (left[i] <= right[j]) ? left[i++] : right[j++];",
  "    while (i < (int)left.size()) a[k++] = left[i++];",
  "    while (j < (int)right.size()) a[k++] = right[j++];",
  "}",
  "",
  "void mergeSort(vector<int>& a, int lo, int hi) {",
  "    if (lo >= hi) return;",
  "    int mid = (lo + hi) / 2;",
  "    mergeSort(a, lo, mid);",
  "    mergeSort(a, mid + 1, hi);",
  "    merge(a, lo, mid, hi);",
  "}",
];

function merge(r: Recorder) {
  const n = r.a.length;
  r.snap(11, 'Start', `Merge sort splits the list in halves, sorts each half, then merges them. There are ${n} items.`);

  const mergeRange = (lo: number, mid: number, hi: number) => {
    const left = r.a.slice(lo, mid + 1);
    const leftIds = r.ids.slice(lo, mid + 1);
    const right = r.a.slice(mid + 1, hi + 1);
    const rightIds = r.ids.slice(mid + 1, hi + 1);
    r.snap(2, `Merge [${lo}..${mid}] and [${mid + 1}..${hi}]`, `Copy the two sorted halves (${left.join(', ')} and ${right.join(', ')}), then rebuild indices ${lo} to ${hi} in order.`, { range: [lo, hi] });
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < left.length && j < right.length) {
      r.comparisons++;
      const takeLeft = left[i] <= right[j];
      const v = takeLeft ? left[i] : right[j];
      const id = takeLeft ? leftIds[i] : rightIds[j];
      const why = `Compare ${left[i]} (left) with ${right[j]} (right): ${takeLeft ? `${left[i]} is not larger, so take it from the left` : `${right[j]} is smaller, so take it from the right`}.`;
      if (takeLeft) i++; else j++;
      r.put(k, v, id);
      r.snap(6, `Write ${v} to a[${k}]`, why, { active: [k], range: [lo, hi] });
      k++;
    }
    for (; i < left.length; i++, k++) {
      r.put(k, left[i], leftIds[i]);
      r.snap(7, `Copy ${left[i]} to a[${k}]`, 'The right half is used up, so the rest of the left half goes in as it is.', { active: [k], range: [lo, hi] });
    }
    for (; j < right.length; j++, k++) {
      r.put(k, right[j], rightIds[j]);
      r.snap(8, `Copy ${right[j]} to a[${k}]`, 'The left half is used up, so the rest of the right half goes in as it is.', { active: [k], range: [lo, hi] });
    }
  };

  const sort = (lo: number, hi: number) => {
    if (lo >= hi) return;
    const mid = Math.floor((lo + hi) / 2);
    r.snap(13, `Split [${lo}..${hi}] at mid = ${mid}`, `Sort the left part [${lo}..${mid}] and the right part [${mid + 1}..${hi}] separately, then merge them.`, { range: [lo, hi] });
    sort(lo, mid);
    sort(mid + 1, hi);
    mergeRange(lo, mid, hi);
  };
  sort(0, n - 1);
}

/* ----------------------------------------------------------------- quick */

const QUICK = [
  "void quickSort(vector<int>& a, int lo, int hi) {",
  "    if (lo >= hi) return;",
  "    int pivot = a[hi], i = lo;",
  "    for (int j = lo; j < hi; j++) {",
  "        if (a[j] < pivot) {",
  "            swap(a[i], a[j]);",
  "            i++;",
  "        }",
  "    }",
  "    swap(a[i], a[hi]);",
  "    quickSort(a, lo, i - 1);",
  "    quickSort(a, i + 1, hi);",
  "}",
  "",
  "// Other pivot rules: choose index p, then move it to the end.",
  "void movePivot(vector<int>& a, int p, int hi) {",
  "    swap(a[p], a[hi]);",
  "}",
];

function quick(r: Recorder) {
  const n = r.a.length;
  r.snap(1, 'Start', `Quick sort picks a pivot, puts smaller values before it and larger after it, then repeats on both sides. There are ${n} items.`);
  const sort = (lo: number, hi: number) => {
    if (lo > hi) return;
    if (lo === hi) {
      r.done.add(lo);
      r.snap(2, `One item at index ${lo}`, 'A range with one item is already sorted, so it is in its final place.', { active: [lo], range: [lo, lo] });
      return;
    }
    const rule = r.opts.pivot ?? 'last';
    if (rule !== 'last') {
      const mid = Math.floor((lo + hi) / 2);
      let p = hi;
      let why = '';
      if (rule === 'first') { p = lo; why = `first item a[${lo}] = ${r.a[lo]}`; }
      else if (rule === 'middle') { p = mid; why = `middle item a[${mid}] = ${r.a[mid]}`; }
      else if (rule === 'median3') {
        const c = [lo, mid, hi];
        r.comparisons += 3;
        const sorted = [...c].sort((x, y) => r.a[x] - r.a[y] || x - y);
        p = sorted[1];
        why = `median of a[${lo}] = ${r.a[lo]}, a[${mid}] = ${r.a[mid]} and a[${hi}] = ${r.a[hi]}, which is a[${p}] = ${r.a[p]}`;
      } else {
        r.rand = (Math.imul(r.rand, 1664525) + 1013904223) >>> 0;
        p = lo + (r.rand % (hi - lo + 1));
        why = `random item a[${p}] = ${r.a[p]} (the random numbers are seeded from the list, so a replay is identical)`;
      }
      if (p !== hi) {
        const x = r.a[p];
        const y = r.a[hi];
        r.swap(p, hi);
        r.snap(17, `Move the pivot ${x} to the end`, `The pivot rule picks the ${why}. Swap it with a[${hi}] = ${y} so the partition can use the last place as the pivot.`, { active: [p, hi], range: [lo, hi] });
      } else {
        r.snap(17, `Pivot is already at the end`, `The pivot rule picks the ${why}, which is already the last item of [${lo}..${hi}].`, { active: [hi], range: [lo, hi] });
      }
    }
    const pivot = r.a[hi];
    let i = lo;
    r.snap(3, `Pivot = a[${hi}] = ${pivot}`, `Use ${rule === 'last' ? 'the last item' : 'the chosen item, now at the end,'} of [${lo}..${hi}] as the pivot. i marks where the next smaller value will go.`, { active: [hi], marked: hi, label: 'pivot', range: [lo, hi] });
    for (let j = lo; j < hi; j++) {
      r.comparisons++;
      const less = r.a[j] < pivot;
      r.snap(5, `Compare a[${j}] = ${r.a[j]} with pivot ${pivot}`, less ? `${r.a[j]} is smaller than the pivot, so it belongs on the left side.` : `${r.a[j]} is not smaller than the pivot, so it stays on the right side.`, { active: [j], marked: hi, label: 'pivot', range: [lo, hi] });
      if (less) {
        const moved = i !== j;
        const x = r.a[i];
        r.swap(i, j);
        r.snap(6, moved ? `Swap a[${i}] = ${x} with a[${j}] = ${r.a[i]}` : `a[${j}] is already at i = ${i}`, moved ? `Move the small value to index ${i}, then i becomes ${i + 1}.` : `No swap is needed, then i becomes ${i + 1}.`, { active: [i, j], marked: hi, label: 'pivot', range: [lo, hi] });
        i++;
      }
    }
    r.swap(i, hi);
    r.done.add(i);
    r.snap(10, `Place the pivot ${pivot} at index ${i}`, `Everything left of index ${i} is smaller and everything right of it is not, so ${pivot} is in its final place.`, { active: [i], range: [lo, hi] });
    sort(lo, i - 1);
    sort(i + 1, hi);
  };
  sort(0, n - 1);
}

/* ------------------------------------------------------------------ heap */

const HEAP = [
  "void siftDown(vector<int>& a, int i, int size) {",
  "    while (2 * i + 1 < size) {",
  "        int c = 2 * i + 1;",
  "        if (c + 1 < size && a[c + 1] > a[c]) c++;",
  "        if (a[c] <= a[i]) break;",
  "        swap(a[i], a[c]);",
  "        i = c;",
  "    }",
  "}",
  "",
  "void heapSort(vector<int>& a) {",
  "    int n = a.size();",
  "    for (int i = n / 2 - 1; i >= 0; i--)",
  "        siftDown(a, i, n);",
  "    for (int end = n - 1; end >= 1; end--) {",
  "        swap(a[0], a[end]);",
  "        siftDown(a, 0, end);",
  "    }",
  "}",
];

function heap(r: Recorder) {
  const n = r.a.length;
  r.snap(11, 'Start', `Heap sort first arranges the list as a max-heap (every parent is at least as large as its children), then repeatedly moves the largest value to the end. There are ${n} items.`);

  const sift = (start: number, size: number) => {
    let i = start;
    const range = rng(0, size - 1);
    for (;;) {
      const l = 2 * i + 1;
      if (l >= size) return;
      let c = l;
      if (l + 1 < size) {
        r.comparisons++;
        const rightBigger = r.a[l + 1] > r.a[l];
        r.snap(4, `Compare children a[${l}] = ${r.a[l]} and a[${l + 1}] = ${r.a[l + 1]}`, `The larger child is ${rightBigger ? `a[${l + 1}]` : `a[${l}]`}.`, { active: [l, l + 1], range });
        if (rightBigger) c = l + 1;
      }
      r.comparisons++;
      const bigger = r.a[c] > r.a[i];
      r.snap(5, `Compare child a[${c}] = ${r.a[c]} with parent a[${i}] = ${r.a[i]}`, bigger ? `The child is larger, so the parent has to move down.` : `The parent is at least as large, so this part is a heap again.`, { active: [i, c], range });
      if (!bigger) return;
      const x = r.a[i];
      const y = r.a[c];
      r.swap(i, c);
      r.snap(6, `Swap ${x} and ${y}`, `The larger value ${y} moves up to index ${i}. Continue from index ${c}.`, { active: [i, c], range });
      i = c;
    }
  };

  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    r.snap(13, `Build the heap: sift down index ${i}`, `Make sure the subtree at index ${i} is a max-heap by sinking a[${i}] = ${r.a[i]} to its place.`, { active: [i], range: rng(0, n - 1) });
    sift(i, n);
  }
  for (let end = n - 1; end >= 1; end--) {
    const x = r.a[0];
    const y = r.a[end];
    r.swap(0, end);
    r.done.add(end);
    r.snap(16, `Move the maximum ${x} to index ${end}`, `The root is the largest value. Swap it with a[${end}] = ${y}; index ${end} is now final and leaves the heap.`, { active: [0, end], range: rng(0, end - 1) });
    sift(0, end);
  }
}


/* ----------------------------------------------------------------- shell */

const SHELL = [
  "void shellSort(vector<int>& a) {",
  "    int n = a.size();",
  "    for (int gap = n / 2; gap > 0; gap /= 2) {",
  "        for (int i = gap; i < n; i++) {",
  "            int key = a[i], j = i;",
  "            while (j >= gap && a[j - gap] > key) {",
  "                a[j] = a[j - gap];",
  "                j -= gap;",
  "            }",
  "            a[j] = key;",
  "        }",
  "    }",
  "}",
];

function shell(r: Recorder) {
  const n = r.a.length;
  r.snap(2, 'Start', `Shell sort is insertion sort on items that are far apart first, then closer and closer. The distance is called the gap. There are ${n} items.`);
  for (let gap = Math.floor(n / 2); gap > 0; gap = Math.floor(gap / 2)) {
    r.snap(3, `Gap ${gap}`, `Treat every ${gap === 1 ? 'item' : `${gap}th item`} as one short list and insertion-sort those lists. ${gap === 1 ? 'With a gap of 1 this is plain insertion sort, but the list is now almost sorted, so it is fast.' : 'Large moves now save many small moves later.'}`);
    for (let i = gap; i < n; i++) {
      const key = r.a[i];
      const keyId = r.ids[i];
      let j = i;
      r.snap(5, `Pick up key = ${key}`, `Take a[${i}] = ${key}. Compare it with the items ${gap} places apart to its left.`, { active: [i], held: key });
      while (j >= gap) {
        r.comparisons++;
        const bigger = r.a[j - gap] > key;
        r.snap(6, `Compare a[${j - gap}] = ${r.a[j - gap]} with key ${key}`, bigger ? `${r.a[j - gap]} is larger than ${key}, so it moves ${gap} place${gap === 1 ? '' : 's'} right.` : `${r.a[j - gap]} is not larger than ${key}, so the key stays here.`, { active: [j - gap, j], held: key });
        if (!bigger) break;
        r.put(j, r.a[j - gap], r.ids[j - gap]);
        r.snap(7, `Move a[${j - gap}] to index ${j}`, `Copy ${r.a[j]} ${gap} place${gap === 1 ? '' : 's'} to the right to make room.`, { active: [j], held: key });
        j -= gap;
      }
      if (j !== i) r.put(j, key, keyId);
      r.snap(10, j === i ? `${key} stays at index ${i}` : `Insert ${key} at index ${j}`, j === i ? 'It is already in order for this gap, so nothing moves.' : 'Drop the key into the gap.', { active: [j] });
    }
  }
}

/* -------------------------------------------------------------- counting */

const COUNTING = [
  "void countingSort(vector<int>& a) {",
  "    int lo = *min_element(a.begin(), a.end());",
  "    int hi = *max_element(a.begin(), a.end());",
  "    vector<int> count(hi - lo + 1, 0);",
  "    for (int x : a) count[x - lo]++;",
  "    for (int k = 1; k < (int)count.size(); k++)",
  "        count[k] += count[k - 1];",
  "    vector<int> out(a.size());",
  "    for (int i = a.size() - 1; i >= 0; i--) {",
  "        count[a[i] - lo]--;",
  "        out[count[a[i] - lo]] = a[i];",
  "    }",
  "    a = out;",
  "}",
];

export const MAX_RANGE = 200;

function counting(r: Recorder) {
  const n = r.a.length;
  if (r.a.some((v) => !Number.isInteger(v))) throw new RangeError('Counting sort needs whole numbers');
  r.snap(1, 'Start', `Counting sort never compares two items. It counts how many times each value appears, then uses the counts to place every item. There are ${n} items.`);
  if (n === 0) return;
  const lo = Math.min(...r.a), hi = Math.max(...r.a);
  if (hi - lo + 1 > MAX_RANGE) throw new RangeError(`Counting sort here needs the biggest and smallest value to be less than ${MAX_RANGE} apart`);
  const size = hi - lo + 1;
  const count = new Array<number>(size).fill(0);
  const labels = Array.from({ length: size }, (_, k) => String(lo + k));
  const showCount = (title = 'count (index = value)'): Aux => ({ title, cells: count.map((c, k) => `${labels[k]}: ${c}`) });
  r.snap(3, `Smallest ${lo}, biggest ${hi}`, `Values run from ${lo} to ${hi}, so we need ${size} counters, one for each possible value.`, { aux: showCount() });
  for (let i = 0; i < n; i++) {
    count[r.a[i] - lo]++;
    r.snap(5, `Count a[${i}] = ${r.a[i]}`, `Add one to the counter of the value ${r.a[i]}. It is now ${count[r.a[i] - lo]}.`, { active: [i], aux: showCount() });
  }
  for (let k = 1; k < size; k++) {
    count[k] += count[k - 1];
    r.snap(7, `Running total at value ${lo + k}`, `${count[k]} items are less than or equal to ${lo + k}. That tells us the last place a ${lo + k} can take.`, { aux: showCount('running totals (items ≤ value)') });
  }
  const out: (number | null)[] = new Array<number | null>(n).fill(null);
  const outIds: number[] = new Array<number>(n).fill(-1);
  const showOut = (): Aux => ({ title: 'out (the new list being built)', cells: out.map((v) => (v === null ? '·' : String(v))) });
  const vals = [...r.a], ids = [...r.ids];
  for (let i = n - 1; i >= 0; i--) {
    const v = vals[i];
    count[v - lo]--;
    out[count[v - lo]] = v;
    outIds[count[v - lo]] = ids[i];
    r.moves++;
    r.snap(11, `Place ${v} at out[${count[v - lo]}]`, `The running total of ${v} was ${count[v - lo] + 1}, so its last place is ${count[v - lo]}. Going from the right keeps equal values in their original order.`, { active: [i], aux: showOut() });
  }
  for (let i = 0; i < n; i++) { r.a[i] = out[i]!; r.ids[i] = outIds[i]; }
  r.snap(13, 'Copy out back into a', 'The new list replaces the old one.', { active: r.a.map((_, i) => i), aux: showOut() });
}

/* ----------------------------------------------------------------- radix */

const RADIX = [
  "void radixSort(vector<int>& a) {",
  "    int mx = *max_element(a.begin(), a.end());",
  "    for (int exp = 1; mx / exp > 0; exp *= 10) {",
  "        vector<int> count(10, 0), out(a.size());",
  "        for (int x : a) count[x / exp % 10]++;",
  "        for (int d = 1; d < 10; d++)",
  "            count[d] += count[d - 1];",
  "        for (int i = a.size() - 1; i >= 0; i--) {",
  "            int d = a[i] / exp % 10;",
  "            out[--count[d]] = a[i];",
  "        }",
  "        a = out;",
  "    }",
  "}",
];

const PLACES = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands', 'millions', 'ten-millions', 'hundred-millions'];

function radix(r: Recorder) {
  const n = r.a.length;
  if (r.a.some((v) => !Number.isInteger(v) || v < 0)) throw new RangeError('Radix sort here needs whole numbers that are 0 or more');
  r.snap(1, 'Start', `Radix sort sorts by the last digit, then the next digit, and so on. Each digit is sorted with a stable counting sort, so earlier work is kept. There are ${n} items.`);
  if (n === 0) return;
  const mx = Math.max(...r.a);
  if (mx >= 1e9) throw new RangeError('Radix sort here needs numbers below 1,000,000,000');
  r.snap(2, `Biggest value ${mx}`, `The biggest value has ${String(mx).length} digit${String(mx).length === 1 ? '' : 's'}, so there will be ${mx === 0 ? 0 : String(mx).length} pass${String(mx).length === 1 ? '' : 'es'}.`);
  let pass = 0;
  for (let exp = 1; Math.floor(mx / exp) > 0; exp *= 10) {
    const place = PLACES[pass++];
    const digit = (v: number) => Math.floor(v / exp) % 10;
    const count = new Array<number>(10).fill(0);
    const showCount = (title: string): Aux => ({ title, cells: count.map((c, d) => `${d}: ${c}`) });
    r.snap(3, `Pass ${pass}: the ${place} digit`, `Sort the whole list by its ${place} digit only (the digit is ${exp === 1 ? 'the last one' : `worth ${exp}`}).`, { aux: showCount('count of each digit') });
    for (let i = 0; i < n; i++) {
      count[digit(r.a[i])]++;
      r.snap(5, `Count the ${place} digit of ${r.a[i]}`, `The ${place} digit of ${r.a[i]} is ${digit(r.a[i])}. Add one to the counter for ${digit(r.a[i])}.`, { active: [i], aux: showCount('count of each digit') });
    }
    for (let d = 1; d < 10; d++) count[d] += count[d - 1];
    r.snap(7, 'Running totals', `Each counter now says how many items have a digit up to that one, which gives the last place for that digit.`, { aux: showCount('running totals') });
    const out: (number | null)[] = new Array<number | null>(n).fill(null);
    const outIds: number[] = new Array<number>(n).fill(-1);
    const vals = [...r.a], ids = [...r.ids];
    const showOut = (): Aux => ({ title: 'out (sorted by this digit so far)', cells: out.map((v) => (v === null ? '·' : String(v))) });
    for (let i = n - 1; i >= 0; i--) {
      const d = digit(vals[i]);
      count[d]--;
      out[count[d]] = vals[i];
      outIds[count[d]] = ids[i];
      r.moves++;
      r.snap(10, `Place ${vals[i]} at out[${count[d]}]`, `Its ${place} digit is ${d}. Going from the right keeps items with the same digit in their current order.`, { active: [i], aux: showOut() });
    }
    for (let i = 0; i < n; i++) { r.a[i] = out[i]!; r.ids[i] = outIds[i]; }
    r.snap(12, `Pass ${pass} done`, `The list is now in order by the ${place} digit${pass > 1 ? ' (and, because the passes are stable, by the digits before it as well)' : ''}.`, { active: r.a.map((_, i) => i), aux: showOut() });
  }
}

/* ---------------------------------------------------------------- bucket */

const BUCKET = [
  "void bucketSort(vector<double>& a) {",
  "    int n = a.size();",
  "    double lo = *min_element(a.begin(), a.end());",
  "    double hi = *max_element(a.begin(), a.end());",
  "    vector<vector<double>> bucket(n);",
  "    for (double x : a) {",
  "        int b = hi == lo ? 0 : (int)((x - lo) / (hi - lo) * (n - 1));",
  "        bucket[b].push_back(x);",
  "    }",
  "    int k = 0;",
  "    for (auto& b : bucket) {",
  "        insertionSort(b);",
  "        for (double x : b) a[k++] = x;",
  "    }",
  "}",
];

function bucket(r: Recorder) {
  const n = r.a.length;
  r.snap(1, 'Start', `Bucket sort spreads the items over ${n} buckets by size, sorts each small bucket, and joins the buckets in order. There are ${n} items.`);
  if (n === 0) return;
  const lo = Math.min(...r.a), hi = Math.max(...r.a);
  const buckets: { v: number; id: number }[][] = Array.from({ length: n }, () => []);
  const show = (): Aux => ({ title: 'buckets', cells: buckets.map((b, k) => `${k}: ${b.length ? b.map((x) => x.v).join(' ') : '–'}`) });
  r.snap(3, `Smallest ${lo}, biggest ${hi}`, `Bucket b gets the values from ${lo} + b·(${hi} − ${lo})/${Math.max(1, n - 1)} up to the next step.`, { aux: show() });
  const vals = [...r.a], ids = [...r.ids];
  for (let i = 0; i < n; i++) {
    const b = hi === lo ? 0 : Math.floor(((vals[i] - lo) / (hi - lo)) * (n - 1));
    buckets[b].push({ v: vals[i], id: ids[i] });
    r.snap(8, `Put ${vals[i]} in bucket ${b}`, hi === lo ? 'All values are equal, so everything goes in bucket 0.' : `(${vals[i]} − ${lo}) / (${hi} − ${lo}) × ${n - 1} = ${(((vals[i] - lo) / (hi - lo)) * (n - 1)).toFixed(2)}, rounded down to ${b}.`, { active: [i], aux: show() });
  }
  let k = 0;
  buckets.forEach((b, bi) => {
    if (b.length === 0) return;
    // insertion sort inside the bucket (stable); comparisons are counted, steps are not recorded one by one
    for (let x = 1; x < b.length; x++) {
      const key = b[x];
      let y = x - 1;
      while (y >= 0) { r.comparisons++; if (b[y].v > key.v) { b[y + 1] = b[y]; y--; } else break; }
      b[y + 1] = key;
    }
    r.snap(12, `Sort bucket ${bi}`, b.length === 1 ? 'A bucket with one item is already sorted.' : `Insertion-sort the ${b.length} items of bucket ${bi}: they become ${b.map((x) => x.v).join(', ')}.`, { aux: show() });
    b.forEach((item) => {
      r.put(k, item.v, item.id);
      r.snap(13, `Write ${item.v} to a[${k}]`, `Copy the items of bucket ${bi} back into the list, in order.`, { active: [k], aux: show() });
      k++;
    });
  });
}

/* ------------------------------------------------------------- registry */

export interface SortAlgorithm {
  id: SortAlgorithmId;
  name: string;
  pseudocode: readonly string[];
  /** What the green "done" bars mean for this algorithm. */
  doneMeaning: 'final' | 'sorted-prefix';
  stable: boolean;
  inPlace: boolean;
  /** What `moves` counts: swaps or writes into the list. */
  moveWord: 'swaps' | 'writes';
  best: string;
  average: string;
  worst: string;
  space: string;
  summary: string;
  tip: string;
  run: (r: Recorder) => void;
}

export const ALGORITHMS: Record<SortAlgorithmId, SortAlgorithm> = {
  bubble: {
    id: 'bubble', name: 'Bubble sort', pseudocode: BUBBLE, doneMeaning: 'final', stable: true, inPlace: true, moveWord: 'swaps',
    best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)',
    summary: 'Compare neighbours and swap them if they are out of order. After each pass the largest remaining value sits at the end.',
    tip: 'The early exit (stop when a pass has no swaps) is what gives the O(n) best case on sorted input.',
    run: bubble,
  },
  selection: {
    id: 'selection', name: 'Selection sort', pseudocode: SELECTION, doneMeaning: 'final', stable: false, inPlace: true, moveWord: 'swaps',
    best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)',
    summary: 'Find the smallest remaining value and swap it into the next place on the left.',
    tip: 'At most n − 1 swaps, which is the fewest of these algorithms, but it always makes about n²/2 comparisons. It is not stable.',
    run: selection,
  },
  insertion: {
    id: 'insertion', name: 'Insertion sort', pseudocode: INSERTION, doneMeaning: 'sorted-prefix', stable: true, inPlace: true, moveWord: 'writes',
    best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)',
    summary: 'Grow a sorted part at the left. Take the next value and slide larger values right until it fits.',
    tip: 'Fast on nearly sorted lists, which is why real libraries use it for small pieces. The green bars are sorted among themselves but not final yet.',
    run: insertion,
  },
  merge: {
    id: 'merge', name: 'Merge sort', pseudocode: MERGE, doneMeaning: 'sorted-prefix', stable: true, inPlace: false, moveWord: 'writes',
    best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)',
    summary: 'Split the list in halves until single items remain, then merge sorted halves back together.',
    tip: 'Always O(n log n), and stable when ties are taken from the left half (the ≤ test). It needs extra space for the copies.',
    run: merge,
  },
  quick: {
    id: 'quick', name: 'Quick sort', pseudocode: QUICK, doneMeaning: 'final', stable: false, inPlace: true, moveWord: 'swaps',
    best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)',
    summary: 'Pick a pivot, move smaller values before it and larger after it, then sort each side the same way.',
    tip: 'With the last item as pivot, an already sorted list is the worst case: every split is lopsided, giving O(n²). Try the "Already sorted" example.',
    run: quick,
  },
  heap: {
    id: 'heap', name: 'Heap sort', pseudocode: HEAP, doneMeaning: 'final', stable: false, inPlace: true, moveWord: 'swaps',
    best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)',
    summary: 'Build a max-heap, then repeatedly swap the largest value (the root) to the end and repair the heap.',
    tip: 'Guaranteed O(n log n) with no extra space, but not stable. In the array, the children of index i are 2i + 1 and 2i + 2.',
    run: heap,
  },
  shell: {
    id: 'shell', name: 'Shell sort', pseudocode: SHELL, doneMeaning: 'final', stable: false, inPlace: true, moveWord: 'writes',
    best: 'O(n log n)', average: 'about O(n^1.5)', worst: 'O(n²)', space: 'O(1)',
    summary: 'Insertion sort on items that are far apart first, then closer, ending with a gap of 1 on a nearly sorted list.',
    tip: 'The running time depends on the gap sequence. Halving the gap (n/2, n/4, ... 1) gives O(n²) in the worst case; cleverer sequences are faster. It is not stable.',
    run: shell,
  },
  counting: {
    id: 'counting', name: 'Counting sort', pseudocode: COUNTING, doneMeaning: 'final', stable: true, inPlace: false, moveWord: 'writes',
    best: 'O(n + k)', average: 'O(n + k)', worst: 'O(n + k)', space: 'O(n + k)',
    summary: 'Count how many times each value occurs, turn the counts into running totals, and place each item straight into its final position. No comparisons.',
    tip: 'k is the size of the value range (biggest minus smallest, plus 1). It beats O(n log n) when k is small, but is wasteful when the values are spread far apart. Going from the right makes it stable. Whole numbers only.',
    run: counting,
  },
  radix: {
    id: 'radix', name: 'Radix sort', pseudocode: RADIX, doneMeaning: 'final', stable: true, inPlace: false, moveWord: 'writes',
    best: 'O(d(n + b))', average: 'O(d(n + b))', worst: 'O(d(n + b))', space: 'O(n + b)',
    summary: 'Sort by the last digit, then the next, up to the first digit, each time with a stable counting sort.',
    tip: 'd is the number of digits and b the base (10 here). Stability of each pass is what makes the whole method work. Whole numbers, 0 or more.',
    run: radix,
  },
  bucket: {
    id: 'bucket', name: 'Bucket sort', pseudocode: BUCKET, doneMeaning: 'final', stable: true, inPlace: false, moveWord: 'writes',
    best: 'O(n + k)', average: 'O(n + k)', worst: 'O(n²)', space: 'O(n + k)',
    summary: 'Spread the items over buckets by size, sort each small bucket, then join the buckets in order.',
    tip: 'Fast when the values are spread evenly. If most items land in one bucket the work becomes that bucket\'s insertion sort, O(n²). Works for any numbers, including decimals.',
    run: bucket,
  },
};

export const ALGORITHM_IDS = Object.keys(ALGORITHMS) as SortAlgorithmId[];

export function traceSort(id: SortAlgorithmId, values: readonly number[], options: SortOptions = {}): ExecutionTrace<SortState, SortResult> {
  if (values.length > MAX_ITEMS) throw new RangeError(`The list has more than ${MAX_ITEMS} items`);
  if (values.some((v) => !Number.isFinite(v))) throw new TypeError('Every list value must be a number');
  const algo = ALGORITHMS[id];
  if (!algo) throw new RangeError(`Unknown sorting algorithm: ${String(id)}`);

  const r = new Recorder(values, options);
  r.rand = (Math.abs(values.reduce((acc, v) => acc + Math.floor(v * 7), 0)) + values.length * 31 + 12345) >>> 0;
  algo.run(r);
  for (let i = 0; i < r.a.length; i++) r.done.add(i);
  r.snap(undefined, 'Sorted', `Every item is in its place after ${r.comparisons} comparison${r.comparisons === 1 ? '' : 's'} and ${r.moves} move${r.moves === 1 ? '' : 's'}.`, {}, 'done');
  return { steps: r.steps, result: { sorted: [...r.a], origin: [...r.ids], comparisons: r.comparisons, moves: r.moves } };
}

export const describeResult = (r: SortResult): string =>
  r.sorted.length === 0 ? 'Empty list: nothing to sort' : `Sorted: ${r.sorted.join(', ')}`;

/** Do equal values keep the order they had in the input? Reads the result of one run. */
export function stabilityReport(values: readonly number[], r: SortResult): { stable: boolean; text: string } {
  const lastSeen = new Map<number, number>();
  for (let k = 0; k < r.sorted.length; k++) {
    const v = r.sorted[k];
    const prev = lastSeen.get(v);
    if (prev !== undefined && r.origin[k] < prev) {
      return { stable: false, text: `Not stable on this list: two equal ${v}s swapped their original order (the one that started at position ${r.origin[k] + 1} now comes before the one that started at position ${prev + 1}).` };
    }
    lastSeen.set(v, r.origin[k]);
  }
  const dup = new Set(values.filter((v, i) => values.indexOf(v) !== i));
  return { stable: true, text: dup.size === 0 ? 'The list has no equal values, so stability cannot show up here. Try the "With duplicates" example.' : 'Stable on this list: equal values kept their original order.' };
}
