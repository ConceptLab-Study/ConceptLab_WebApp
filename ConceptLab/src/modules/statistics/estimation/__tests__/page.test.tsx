import { pageTests } from '../../shared/pageTestKit';
import { EstimationPage } from '../EstimationPage';

pageTests('Estimation', EstimationPage, { title: 'Estimation', firstAnswer: /95% confidence interval for the mean: \(49\.3867, 54\.6133\)/, example: 'Poll', exampleAnswer: /Wald \(0\.2178, 0\.3422\)/, badField: 'Confidence level', badValue: '2' });
