import { mathPageTests } from '../../shared/mathPageTestKit';
import { MultivariablePage } from '../MultivariablePage';

mathPageTests('Multivariable calculus', MultivariablePage, { title: 'Multivariable calculus', firstAnswer: /1\.06066/, example: 'Bowl', exampleAnswer: /=2\(\d+\)/, badField: 'Point x', badValue: 'abc' });
