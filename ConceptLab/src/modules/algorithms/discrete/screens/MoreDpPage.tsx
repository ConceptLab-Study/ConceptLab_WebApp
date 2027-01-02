import { DiscretePage } from '../DiscretePage';
import { DP_MORE } from '../dp-more';

export function MoreDpPage() {
  return <DiscretePage title="More dynamic programming" intro="Eight more problems solved by filling a table or a short list: counting coin sets, a knapsack and an LCS that use almost no memory, palindromes inside a string, splitting numbers into two equal halves, a fast increasing subsequence, word break and the best block of numbers." methods={DP_MORE} emptyText="Empty list" />;
}
