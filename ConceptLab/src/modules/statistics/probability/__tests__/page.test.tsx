import { pageTests } from '../../shared/pageTestKit';
import { ProbabilityPage } from '../ProbabilityPage';

pageTests('Probability', ProbabilityPage, { title: 'Probability', firstAnswer: /5P2 = 20, 5C2 = 10, 5\^2 = 25/, example: 'Medical test', exampleAnswer: /P\(A \| B\) = 0\.161/, badField: 'n', badValue: '40' });
