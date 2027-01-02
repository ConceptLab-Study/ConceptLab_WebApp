import { DiscretePage } from '../DiscretePage';
import { LOGIC_SETS } from '../logic-sets';

export function LogicSetsPage() {
  return <DiscretePage title="Logic, sets and relations" intro="Truth tables and equivalent formulas, the usual set operations, all subsets of a set, and the properties of a relation with its transitive closure." methods={LOGIC_SETS} emptyText="Empty set (no elements)" />;
}
