import { DiscretePage } from '../DiscretePage';
import { NUMBER_SYSTEMS } from '../number-systems';

export function NumberSystemsPage() {
  return <DiscretePage title="Number systems and codes" intro="How computers write numbers: converting between bases, negative numbers in two's complement, binary addition with overflow, Gray code, and the Hamming code that repairs a flipped bit." methods={NUMBER_SYSTEMS} />;
}
