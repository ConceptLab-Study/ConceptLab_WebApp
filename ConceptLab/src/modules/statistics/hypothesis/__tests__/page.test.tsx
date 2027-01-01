import { pageTests } from '../../shared/pageTestKit';
import { HypothesisPage } from '../HypothesisPage';

pageTests('Hypothesis testing', HypothesisPage, { title: 'Hypothesis testing', firstAnswer: /z = 1\.5, p-value = 0\.1336: do not reject H₀ at α = 0\.05/, example: 'Linked variables', exampleAnswer: /χ² = 4, df = 1, p-value = 0\.0455: reject/, badField: 'Significance level α', badValue: '0.9' });
