import { mathPageTests } from '../../shared/mathPageTestKit';
import { LinearAlgebraPage } from '../LinearAlgebraPage';

mathPageTests('Linear algebra', LinearAlgebraPage, { title: 'Linear algebra', firstAnswer: /x/, example: 'Inverse 2×2', exampleAnswer: /A/, badField: 'Matrix A', badValue: '1 2\n3' });
