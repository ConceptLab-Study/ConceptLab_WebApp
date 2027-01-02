import { DiscretePage } from '../DiscretePage';
import { NUMBER_THEORY } from '../number-theory';

export function NumberTheoryPage() {
  return <DiscretePage title="Number theory" intro="Divisors, primes and remainders: the greatest common divisor, modular inverses, the sieve of Eratosthenes, fast powers, prime factors and the Chinese remainder theorem." methods={NUMBER_THEORY} />;
}
