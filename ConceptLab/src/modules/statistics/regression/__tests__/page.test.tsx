import { pageTests } from '../../shared/pageTestKit';
import { RegressionPage } from '../RegressionPage';

pageTests('Regression and ANOVA', RegressionPage, { title: 'Regression and ANOVA', firstAnswer: /ŷ = 0\.0357 \+ 1\.9976x/, example: 'Three teaching methods', exampleAnswer: /F\(2, 12\) = /, badField: 'x values', badValue: '1, 2' });
