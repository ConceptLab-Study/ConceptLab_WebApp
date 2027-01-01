import { pageTests } from '../../shared/pageTestKit';
import { BayesNetPage } from '../BayesNetPage';

pageTests('Bayesian network', BayesNetPage, { title: 'Bayesian network', firstAnswer: /P\(Burglary = T \| JohnCalls = T, MaryCalls = T\) = 0\.2842/, example: 'Explaining away', exampleAnswer: /d-connected given Alarm/, badField: 'Query variable', badValue: 'Nope' });
