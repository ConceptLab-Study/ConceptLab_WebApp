import { DiscretePage } from '../DiscretePage';
import { BOOLEAN } from '../boolean';

export function BooleanPage() {
  return <DiscretePage title="Boolean minimisation" intro="Make a logic function shorter: the long standard forms, then Quine–McCluskey and the Karnaugh map to find the simplest sum of products." methods={BOOLEAN} />;
}
