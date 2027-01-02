import { DiscretePage } from '../DiscretePage';
import { AUTOMATA_2 } from '../grammars';

export function GrammarsPage() {
  return <DiscretePage title="Regular expressions, grammars, stacks and Turing machines" intro="Past finite automata: a regular expression turned into an NFA, grammar parsing with the CYK table, a stack machine, and a Turing machine you can program with rules." methods={AUTOMATA_2} />;
}
