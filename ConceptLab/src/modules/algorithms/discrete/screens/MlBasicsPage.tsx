import { DiscretePage } from '../DiscretePage';
import { ML_METHODS } from '../ai-ml';

export function MlBasicsPage() {
  return <DiscretePage title="AI and machine learning basics" intro="Eight classic machine-learning methods worked on tiny data, so every number can be followed: fitting a line by gradient descent, grouping points with k-means, classifying with nearest neighbours, the perceptron, the best split of a decision tree, naive Bayes, the scores that judge a classifier, and logistic regression. These are ordinary calculations, with no AI service involved." methods={ML_METHODS} emptyText="Empty list" />;
}
