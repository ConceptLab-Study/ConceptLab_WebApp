import { DiscretePage } from '../DiscretePage';
import { COUNTING } from '../counting';

export function CountingPage() {
  return <DiscretePage title="Counting and graph degrees" intro="Choosing and arranging: Pascal's triangle, permutations and combinations listed in order, inclusion–exclusion, and which degree lists can belong to a graph." methods={COUNTING} />;
}
