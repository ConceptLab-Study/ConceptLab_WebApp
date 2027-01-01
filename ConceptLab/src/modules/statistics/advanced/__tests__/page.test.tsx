import { pageTests } from '../../shared/pageTestKit';
import { AdvancedPage } from '../AdvancedPage';

pageTests('Advanced statistics', AdvancedPage, { title: 'Advanced statistics', firstAnswer: /U = /, example: 'Weather chain', exampleAnswer: /stationary distribution/, badField: 'Sample A', badValue: '1, 2' });
