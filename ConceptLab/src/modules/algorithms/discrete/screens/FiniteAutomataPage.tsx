import { DiscretePage } from '../DiscretePage';
import { AUTOMATA_1 } from '../automata';

export function FiniteAutomataPage() {
  return <DiscretePage title="Finite automata" intro="Machines with a handful of states: run a word through a DFA or an NFA, turn an NFA into a DFA with the subset construction, and shrink a DFA to its smallest form." methods={AUTOMATA_1} />;
}
