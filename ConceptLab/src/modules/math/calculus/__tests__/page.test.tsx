import { mathPageTests } from '../../shared/mathPageTestKit';
import { CalculusPage } from '../CalculusPage';

mathPageTests('Calculus', CalculusPage, { title: 'Calculus', firstAnswer: /lim/, example: '√2', exampleAnswer: /1\.41421/, badField: 'Point x', badValue: 'abc' });
