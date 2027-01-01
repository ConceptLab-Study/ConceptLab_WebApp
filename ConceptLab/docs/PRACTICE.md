# Function graphs, put in order, practice (0.27.0)

## Function graphs
`src/modules/math/graphing/solver.ts` uses the safe formula parser (`math/shared/expr.ts`, no eval). `sample` splits a curve where it is undefined or jumps across the picture; `crossings` finds sign changes on a grid and refines them by bisection, rejecting poles; `keyPoints` gives roots, the y-intercept and peaks, valleys or flat points from the derivative; `meets` finds where two curves cross.

## Snippets
`src/modules/practice/snippets.ts` holds ten short C++ functions. Each line has a plain-English sentence and a reason; each snippet has decoy lines and calls with the exact expected output. `snippets.test.ts` runs every call in the interpreter and also puts each decoy in place of the line it imitates and checks the program then gives a wrong answer or does not finish.

## Put in order
`reorder.ts` makes a seeded shuffle that is never the answer and checks an order. Lines with identical text are interchangeable. Wrong lines are told where they belong and why. Decoys must be left out.

## Practice
`questions.ts` runs a snippet in the interpreter and asks about the step after a chosen one: the next line (options from the same program) or the value a variable gets. Answers are read from the run, so they are what the program does.
