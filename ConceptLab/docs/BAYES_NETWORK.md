# Bayesian network page

Route `/algorithms/bayes-network`.

Network text, one node per line: `Name: p` for a root, or `Name | Parent1 Parent2: p1 p2 ...` where the numbers are P(Name = true) for each combination of the parents, in the order TT, TF, FT, FF (first parent changes slowest). Two to six true/false nodes, at most three parents each, no cycles.

- **Query by enumeration**: P(query | evidence) from the sum of joint probabilities of every assignment that agrees with the evidence, shown row by row with the product of CPT entries, then normalised. Evidence like `JohnCalls=T, MaryCalls=F`.
- **d-separation**: moralised ancestral graph method (keep ancestors, marry parents, drop arrows, delete the given nodes, search). Each stage is drawn; married edges are dashed.

Tests include the textbook alarm network (0.2842), Bayes' rule recomputed from scratch on 200 random networks, and a check on 150 random networks that d-separated pairs are numerically independent while d-connected pairs are dependent.
