import { DiscretePage } from '../DiscretePage';
import { SEQUENTIAL } from '../sequential';

export function SequentialPage() {
  return <DiscretePage title="Flip-flops, counters and state machines" intro="Circuits with memory: how D, T, JK and SR flip-flops change at each clock pulse, how counters step, and a state machine that spots a bit pattern." methods={SEQUENTIAL} />;
}
