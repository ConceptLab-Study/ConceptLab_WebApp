# AGENTS.md

Rules for any AI coding agent working in this repository.

1. Read `README.md` and the files in `docs/` before making significant changes.
2. Inspect the existing code before assuming a feature is missing.
3. Preserve the architecture and reuse existing components. Do not rewrite working features unnecessarily.
4. Keep solvers (calculation code) separate from UI. A solver must be testable without React. Visualizers render the state they are given and never calculate their own answer.
5. Solvers must be deterministic. Never add AI to core calculations or algorithms.
6. Never use `eval()` or `new Function()` on user input.
7. Do not add authentication, a database or a backend without a concrete requirement.
8. Add dependencies only when a real module needs them.
9. Work on a feature branch. Never push directly to `main` or merge without the owner's approval.
10. Never commit API keys, tokens, passwords or other secrets.
11. Never claim a feature is complete if it has not been tested.
12. Do not delete documentation or major functionality without permission.
13. After each feature, update `docs/MODULE_REGISTRY.md`, `docs/CHANGELOG.md`, and `docs/KNOWN_ISSUES.md` where relevant.
14. Before coding a substantial task, state the intended scope and the files likely to change.
15. When finished, report: files changed, behaviour implemented, tests run with exact results, known issues, and commit or PR status.

Commands: `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`, `npm run test:e2e`.
