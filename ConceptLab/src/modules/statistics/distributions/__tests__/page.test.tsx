import { pageTests } from '../../shared/pageTestKit';
import { DistributionsPage } from '../DistributionsPage';

pageTests('Distributions', DistributionsPage, { title: 'Distributions', firstAnswer: /P\(X = 3\) = 0\.2668/, example: 'IQ scores', exampleAnswer: /P\(85 < X < 130\) = 0\.8186/, badField: 'n', badValue: '500' });
