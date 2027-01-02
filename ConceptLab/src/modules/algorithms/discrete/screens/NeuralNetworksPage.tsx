import { DiscretePage } from '../DiscretePage';
import { NN_METHODS } from '../ai-nn';

export function NeuralNetworksPage() {
  return <DiscretePage title="Neural network basics" intro="The pieces of a neural network, worked on tiny examples: one neuron, the common activation functions, a forward pass through a small network, backpropagation (how the network learns from its mistake), softmax with cross-entropy, and gradient descent on a curve to see what the learning rate does. These are ordinary calculations, with no AI service involved." methods={NN_METHODS} emptyText="Empty list" />;
}
