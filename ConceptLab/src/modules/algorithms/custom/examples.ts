export const EXAMPLES: { label: string; code: string }[] = [
  {
    label: 'Binary search (C++)',
    code: `int binarySearch(vector<int>& a, int target) {
  int low = 0, high = a.size() - 1;
  while (low <= high) {
    int mid = (low + high) / 2;
    if (a[mid] == target) return mid;
    else if (a[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}

vector<int> a = {2, 5, 8, 12, 16, 23, 38, 56};
int result = binarySearch(a, 23);
cout << "index " << result << endl;`,
  },
  {
    label: 'Bubble sort (C++)',
    code: `void bubbleSort(vector<int>& a) {
  int n = a.size();
  for (int i = 0; i < n - 1; i++) {
    for (int j = 0; j < n - i - 1; j++) {
      if (a[j] > a[j + 1]) {
        swap(a[j], a[j + 1]);
      }
    }
  }
}

vector<int> a = {5, 2, 9, 1, 7};
bubbleSort(a);
for (int x : a) cout << x << " ";`,
  },
  {
    label: 'Factorial (recursion)',
    code: `int fact(int n) {
  if (n <= 1) return 1;
  return n * fact(n - 1);
}

int r = fact(4);
cout << r;`,
  },
  {
    label: 'GCD (JavaScript)',
    code: `function gcd(a, b) {
  while (b !== 0) {
    let t = a % b;
    a = b;
    b = t;
  }
  return a;
}

console.log(gcd(48, 18));`,
  },
  {
    label: 'Prefix sums (JavaScript)',
    code: `function prefixSums(a) {
  const p = [0];
  for (let i = 0; i < a.length; i++) {
    p.push(p[i] + a[i]);
  }
  return p;
}

const sums = prefixSums([3, 1, 4, 1, 5]);
console.log(sums);`,
  },
  {
    label: 'Pseudocode (needs AI)',
    code: `Algorithm FindMax(A, n)
  max <- A[1]
  for i <- 2 to n do
    if A[i] > max then max <- A[i]
  return max`,
  },
];
