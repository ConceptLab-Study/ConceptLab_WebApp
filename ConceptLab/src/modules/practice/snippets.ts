/**
 * Short, runnable C++ style functions used by the practice pages. Each line carries a plain-English
 * sentence and the reason it is needed, and each snippet has decoy lines that look right but are wrong.
 * `src/modules/practice/snippets.test.ts` runs every snippet in the interpreter and checks its answers.
 */
export interface SnippetLine { code: string; plain: string; why: string }
export interface Decoy { code: string; plain: string; whyNot: string }
export interface Snippet {
  id: string;
  title: string;
  goal: string;
  head: string;
  body: SnippetLine[];
  decoys: Decoy[];
  /** Calls that run the function. Each prints its answer; `expect` is the exact output. */
  calls: { code: string; expect: string }[];
}

const L = (code: string, plain: string, why: string): SnippetLine => ({ code, plain, why });
const D = (code: string, plain: string, whyNot: string): Decoy => ({ code, plain, whyNot });
const END_LOOP = 'The loop ends here.';
const END_IF = 'The "if" ends here.';

export const SNIPPETS: readonly Snippet[] = [
  {
    id: 'sum', title: 'Sum of a list', goal: 'Add up every number in the list and give back the total.',
    head: 'int sumArray(vector<int>& a) {',
    body: [
      L('  int total = 0;', 'Start the total at 0.', 'The total needs a starting value before anything is added.'),
      L('  for (int i = 0; i < a.size(); i++) {', 'Go through every position of the list, one at a time.', 'The loop visits positions 0 up to the last one.'),
      L('    total += a[i];', 'Add the number at this position to the total.', 'This is the work done for each item.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return total;', 'Give the total back.', 'It must come after the loop, once every item has been added.'),
    ],
    decoys: [D('    total = a[i];', 'Replace the total with the current number.', 'This throws away the earlier sum each time instead of adding to it.'), D('  int total = 1;', 'Start the total at 1.', 'Starting at 1 makes every answer one too big.')],
    calls: [{ code: 'vector<int> a = {3, 1, 4};\nint r = sumArray(a);\ncout << r << endl;', expect: '8' }, { code: 'vector<int> a = {10, -2, 7, 5};\nint r = sumArray(a);\ncout << r << endl;', expect: '20' }],
  },
  {
    id: 'max', title: 'Largest number', goal: 'Find the biggest number in a list.',
    head: 'int maxArray(vector<int>& a) {',
    body: [
      L('  int best = a[0];', 'Take the first number as the biggest so far.', 'Starting from a real item works even when every number is negative.'),
      L('  for (int i = 1; i < a.size(); i++) {', 'Look at the remaining positions one by one.', 'Position 0 is already in best, so the loop starts at 1.'),
      L('    if (a[i] > best) {', 'If this number is bigger than the biggest so far,', 'Only a bigger number should replace best.'),
      L('      best = a[i];', 'remember it as the new biggest.', 'This updates best.'),
      L('    }', END_IF, 'Closes the if.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return best;', 'Give the biggest back.', 'It must come after the loop, when every item has been seen.'),
    ],
    decoys: [D('  int best = 0;', 'Start the biggest at 0.', 'If every number is negative, 0 would wrongly stay as the answer.'), D('    if (a[i] < best) {', 'If this number is smaller than the biggest so far,', 'That finds the smallest number, not the biggest.')],
    calls: [{ code: 'vector<int> a = {3, 9, 2, 7};\nint r = maxArray(a);\ncout << r << endl;', expect: '9' }, { code: 'vector<int> a = {-8, -3, -12};\nint r = maxArray(a);\ncout << r << endl;', expect: '-3' }],
  },
  {
    id: 'linear', title: 'Linear search', goal: 'Return the position of a target number, or -1 if it is not in the list.',
    head: 'int linearSearch(vector<int>& a, int target) {',
    body: [
      L('  for (int i = 0; i < a.size(); i++) {', 'Go through the positions from the front.', 'Each item is checked in order.'),
      L('    if (a[i] == target) {', 'If this number is the one we want,', 'This is the test for a match.'),
      L('      return i;', 'give back its position and stop.', 'Returning ends the search at the first match.'),
      L('    }', END_IF, 'Closes the if.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return -1;', 'Nothing matched, so give back -1.', 'Only reached after every item failed the test, so it comes after the loop.'),
    ],
    decoys: [D('      return -1;', 'Give back -1 and stop.', 'Inside the loop this would give up after the very first item that does not match.'), D('    if (a[i] != target) {', 'If this number is not the one we want,', 'That tests the opposite of what we need.')],
    calls: [{ code: 'vector<int> a = {5, 8, 2, 9};\nint r = linearSearch(a, 2);\ncout << r << endl;', expect: '2' }, { code: 'vector<int> a = {5, 8, 2, 9};\nint r = linearSearch(a, 7);\ncout << r << endl;', expect: '-1' }],
  },
  {
    id: 'binary', title: 'Binary search', goal: 'Find a target in a sorted list by halving the search area each step.',
    head: 'int binarySearch(vector<int>& a, int target) {',
    body: [
      L('  int low = 0;', 'The search area starts at the first position.', 'low is the left edge of the area still to check.'),
      L('  int high = a.size() - 1;', 'and ends at the last position.', 'high is the right edge of the area.'),
      L('  while (low <= high) {', 'Keep going while the area is not empty.', 'When low passes high there is nothing left to check.'),
      L('    int mid = (low + high) / 2;', 'Look at the middle position.', 'The middle splits the area in two.'),
      L('    if (a[mid] == target) {', 'If the middle number is the target,', 'A match ends the search.'),
      L('      return mid;', 'give back that position.', 'Found it.'),
      L('    }', END_IF, 'Closes the if.'),
      L('    if (a[mid] < target) {', 'If the middle number is too small,', 'Then the target can only be to the right.'),
      L('      low = mid + 1;', 'throw away the left half and the middle.', 'mid has been checked, so the new area starts after it.'),
      L('    } else {', 'Otherwise,', 'The middle number is too big.'),
      L('      high = mid - 1;', 'throw away the right half and the middle.', 'The new area ends before mid.'),
      L('    }', END_IF, 'Closes the else.'),
      L('  }', END_LOOP, 'Closes the while loop.'),
      L('  return -1;', 'The area is empty, so the target is not there. Give back -1.', 'Only reached when the loop ends without a match.'),
    ],
    decoys: [D('      low = mid;', 'Move the left edge to the middle.', 'mid was already checked; keeping it can make the loop run forever.'), D('  while (low < high) {', 'Keep going while there are at least two positions.', 'It skips the case where exactly one position is left, so a hit there is missed.')],
    calls: [{ code: 'vector<int> a = {2, 5, 8, 12, 16, 23, 38};\nint r = binarySearch(a, 23);\ncout << r << endl;', expect: '5' }, { code: 'vector<int> a = {2, 5, 8, 12, 16, 23, 38};\nint r = binarySearch(a, 6);\ncout << r << endl;', expect: '-1' }, { code: 'vector<int> a = {2, 5, 8};\nint r = binarySearch(a, 2);\ncout << r << endl;', expect: '0' }],
  },
  {
    id: 'bubble', title: 'Bubble sort', goal: 'Sort the list by swapping neighbours that are in the wrong order, and count the swaps.',
    head: 'int bubbleSort(vector<int>& a) {',
    body: [
      L('  int swaps = 0;', 'Start counting swaps at 0.', 'A counter must start at a known value.'),
      L('  for (int i = 0; i < a.size() - 1; i++) {', 'Repeat the pass over the list again and again.', 'Each pass moves the biggest remaining number to its place.'),
      L('    for (int j = 0; j < a.size() - 1 - i; j++) {', 'Walk along the unsorted part, comparing neighbours.', 'The last i numbers are already in place, so they are skipped.'),
      L('      if (a[j] > a[j + 1]) {', 'If a number is bigger than the one after it,', 'That pair is in the wrong order.'),
      L('        int t = a[j];', 'save the left number in a spare box,', 'It must be saved first, or it is lost when overwritten.'),
      L('        a[j] = a[j + 1];', 'copy the right number to the left,', 'The left place is now free to take the right number.'),
      L('        a[j + 1] = t;', 'and put the saved number on the right.', 'This completes the swap.'),
      L('        swaps++;', 'Count one more swap.', 'Counted once per swap.'),
      L('      }', END_IF, 'Closes the if.'),
      L('    }', END_LOOP, 'Closes the inner loop.'),
      L('  }', END_LOOP, 'Closes the outer loop.'),
      L('  return swaps;', 'Give back the number of swaps.', 'After all passes are done.'),
    ],
    decoys: [D('        a[j + 1] = a[j];', 'Copy the left number onto the right.', 'Done before saving, it overwrites a[j + 1], so one number is lost and two become equal.'), D('      if (a[j] < a[j + 1]) {', 'If a number is smaller than the one after it,', 'That would sort from biggest to smallest.')],
    calls: [{ code: 'vector<int> a = {4, 2, 3, 1};\nint r = bubbleSort(a);\ncout << r << " " << a[0] << " " << a[3] << endl;', expect: '5 1 4' }, { code: 'vector<int> a = {1, 2, 3};\nint r = bubbleSort(a);\ncout << r << " " << a[0] << " " << a[2] << endl;', expect: '0 1 3' }],
  },
  {
    id: 'insertion', title: 'Insertion sort', goal: 'Sort the list by sliding each number left into its place, and count the slides.',
    head: 'int insertionSort(vector<int>& a) {',
    body: [
      L('  int shifts = 0;', 'Start counting shifts at 0.', 'A counter must start at a known value.'),
      L('  for (int i = 1; i < a.size(); i++) {', 'Take each number from the second one onward.', 'The first number alone is already a sorted group.'),
      L('    int key = a[i];', 'Pick it up and hold it.', 'Its place will be overwritten while others slide, so it is saved first.'),
      L('    int j = i - 1;', 'Start looking just to its left.', 'j walks left through the sorted group.'),
      L('    while (j >= 0 && a[j] > key) {', 'While a bigger number is on the left,', 'Stop at the front of the list or at a number that is not bigger.'),
      L('      a[j + 1] = a[j];', 'slide it one place to the right,', 'This opens a gap further left.'),
      L('      j--;', 'and look one place further left.', 'Moves along.'),
      L('      shifts++;', 'Count one more slide.', 'Counted once per slide.'),
      L('    }', END_LOOP, 'Closes the while loop.'),
      L('    a[j + 1] = key;', 'Drop the held number into the gap.', 'After the loop j + 1 is the gap.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return shifts;', 'Give back the number of slides.', 'After every number has been placed.'),
    ],
    decoys: [D('    a[j] = key;', 'Drop the held number at j.', 'After the loop j points at the number to the left of the gap, so this overwrites it.'), D('    while (j >= 0 && a[j] < key) {', 'While a smaller number is on the left,', 'That sorts from biggest to smallest.')],
    calls: [{ code: 'vector<int> a = {5, 2, 4, 1};\nint r = insertionSort(a);\ncout << r << " " << a[0] << " " << a[3] << endl;', expect: '5 1 5' }, { code: 'vector<int> a = {1, 2, 3};\nint r = insertionSort(a);\ncout << r << " " << a[0] << " " << a[2] << endl;', expect: '0 1 3' }],
  },
  {
    id: 'gcd', title: 'Greatest common divisor', goal: 'Find the biggest number that divides both a and b (Euclid\'s method).',
    head: 'int gcd(int a, int b) {',
    body: [
      L('  while (b != 0) {', 'Keep going until the second number is 0.', 'When b reaches 0 the answer is in a.'),
      L('    int r = a % b;', 'Find the remainder of a divided by b.', 'The remainder replaces the bigger number.'),
      L('    a = b;', 'Move b into a.', 'The old b becomes the new first number.'),
      L('    b = r;', 'Move the remainder into b.', 'It has to come after a = b, because a = b needs the old b.'),
      L('  }', END_LOOP, 'Closes the while loop.'),
      L('  return a;', 'The answer is in a.', 'When b is 0, a holds the common divisor.'),
    ],
    decoys: [D('    b = a;', 'Move a into b.', 'This overwrites b before it is used, so the numbers stop changing in the right way.'), D('  return b;', 'The answer is in b.', 'At the end b is always 0, which is not the answer.')],
    calls: [{ code: 'int r = gcd(48, 18);\ncout << r << endl;', expect: '6' }, { code: 'int r = gcd(17, 5);\ncout << r << endl;', expect: '1' }],
  },
  {
    id: 'factorial', title: 'Factorial', goal: 'Multiply 1 x 2 x ... x n.',
    head: 'int factorial(int n) {',
    body: [
      L('  int result = 1;', 'Start the product at 1.', '1 does not change a product.'),
      L('  for (int i = 2; i <= n; i++) {', 'Go through the numbers from 2 up to n.', 'Multiplying by 1 changes nothing, so 2 is the first useful number.'),
      L('    result *= i;', 'Multiply the product by this number.', 'This builds the answer.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return result;', 'Give the product back.', 'After the loop.'),
    ],
    decoys: [D('  int result = 0;', 'Start the product at 0.', 'Anything multiplied by 0 stays 0, so the answer would always be 0.'), D('  for (int i = 2; i < n; i++) {', 'Go through the numbers from 2 up to n - 1.', 'It leaves out n itself.')],
    calls: [{ code: 'int r = factorial(5);\ncout << r << endl;', expect: '120' }, { code: 'int r = factorial(1);\ncout << r << endl;', expect: '1' }],
  },
  {
    id: 'reverse', title: 'Reverse a list', goal: 'Reverse the list in place by swapping from both ends.',
    head: 'int reverseArray(vector<int>& a) {',
    body: [
      L('  int lo = 0;', 'One marker starts at the front.', 'lo walks right.'),
      L('  int hi = a.size() - 1;', 'The other starts at the back.', 'hi walks left.'),
      L('  while (lo < hi) {', 'Keep swapping until the markers meet.', 'When they meet or cross, every pair has been swapped.'),
      L('    int t = a[lo];', 'Save the front number.', 'It is needed after the front place is overwritten.'),
      L('    a[lo] = a[hi];', 'Copy the back number to the front.', 'Fills the front place.'),
      L('    a[hi] = t;', 'Put the saved number at the back.', 'Completes the swap.'),
      L('    lo++;', 'Move the front marker right.', 'Next pair.'),
      L('    hi--;', 'Move the back marker left.', 'Next pair.'),
      L('  }', END_LOOP, 'Closes the while loop.'),
      L('  return a[0];', 'Give back the new first number.', 'After the loop.'),
    ],
    decoys: [D('  while (lo < hi - 1) {', 'Keep swapping while the markers are at least two places apart.', 'It stops one swap too early, so the two middle numbers stay in the wrong order.'), D('    a[hi] = a[lo];', 'Copy the front number to the back.', 'The back number is overwritten before it is copied to the front, so it is lost.')],
    calls: [{ code: 'vector<int> a = {1, 2, 3, 4};\nint r = reverseArray(a);\ncout << r << " " << a[1] << " " << a[3] << endl;', expect: '4 3 1' }, { code: 'vector<int> a = {7, 8, 9};\nint r = reverseArray(a);\ncout << r << " " << a[2] << endl;', expect: '9 7' }],
  },
  {
    id: 'fib', title: 'Fibonacci (loop)', goal: 'Return the nth Fibonacci number: 0, 1, 1, 2, 3, 5, 8 ...',
    head: 'int fib(int n) {',
    body: [
      L('  if (n == 0) {', 'If n is 0,', 'The first Fibonacci number is 0.'),
      L('    return 0;', 'the answer is 0.', 'Needed because the loop below would give 1.'),
      L('  }', END_IF, 'Closes the if.'),
      L('  int prev = 0;', 'Hold the number before the current one.', 'This starts as fib(0).'),
      L('  int cur = 1;', 'Hold the current number.', 'This starts as fib(1).'),
      L('  for (int i = 2; i <= n; i++) {', 'Move forward one position at a time up to n.', 'fib(2) is the first one that needs adding.'),
      L('    int next = prev + cur;', 'The next number is the sum of the last two.', 'This is the Fibonacci rule.'),
      L('    prev = cur;', 'The current number becomes the previous one.', 'It must come before cur is overwritten.'),
      L('    cur = next;', 'The next number becomes the current one.', 'Moves everything along.'),
      L('  }', END_LOOP, 'Closes the for loop.'),
      L('  return cur;', 'Give back the current number.', 'After the loop it is fib(n).'),
    ],
    decoys: [D('    cur = prev;', 'Copy the previous number into the current one.', 'It overwrites cur before the sum is used.'), D('    int next = prev * cur;', 'The next number is the product of the last two.', 'Fibonacci adds, it does not multiply.')],
    calls: [{ code: 'int r = fib(7);\ncout << r << endl;', expect: '13' }, { code: 'int r = fib(0);\ncout << r << endl;', expect: '0' }],
  },
  {
    id: 'power', title: 'Fast power', goal: 'Compute base to the power exp by squaring, in about log(exp) steps.',
    head: 'int power(int base, int exp) {',
    body: [
      L('  int result = 1;', 'Start the answer at 1.', 'Anything to the power 0 is 1.'),
      L('  while (exp > 0) {', 'Repeat until no powers are left.', 'exp is halved each time.'),
      L('    if (exp % 2 == 1) {', 'If the power is odd,', 'An odd power needs one extra factor.'),
      L('      result *= base;', 'multiply the answer by the base once.', 'That is the extra factor.'),
      L('    }', END_IF, 'Closes the if.'),
      L('    base *= base;', 'Square the base.', 'Each step doubles the power the base stands for.'),
      L('    exp /= 2;', 'Halve the power.', 'Half as many powers are left.'),
      L('  }', END_LOOP, 'Closes the while loop.'),
      L('  return result;', 'Give back the answer.', 'After the loop.'),
    ],
    decoys: [D('    exp -= 2;', 'Take 2 off the power.', 'That only shrinks the power slowly, and it does not match squaring the base.'), D('  int result = 0;', 'Start the answer at 0.', 'Every product with 0 stays 0.')],
    calls: [{ code: 'int r = power(2, 10);\ncout << r << endl;', expect: '1024' }, { code: 'int r = power(3, 5);\ncout << r << endl;', expect: '243' }],
  },
];

export const snippetById = (id: string): Snippet | undefined => SNIPPETS.find((s) => s.id === id);

/** The full program: the function followed by one of its calls. */
export const programFor = (s: Snippet, call: number): string => `${[s.head, ...s.body.map((l) => l.code), '}'].join('\n')}\n\n${s.calls[call % s.calls.length].code}`;
