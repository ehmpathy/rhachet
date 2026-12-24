# F3 — CI's thorough run over a local full sweep

## .the fork
- **local**: run `THOROUGH=true npm run test` as stone 3.1 says: every tier, unscoped, on this box
- **scoped + CI**: run each defect's suites and the tiers the change touches locally; CI's `THOROUGH=true` run on the pr is the full sweep

## .taken, why
scoped + CI. `rule.forbid.local-full-test-sweeps` grades a local unscoped sweep a blocker: CI runs the full sweep on every push, on a clean checkout, and the local copy only adds minutes. the stone's template is generic across repos; this repo's rule is specific. the outcome owed is a green pr, which CI proves.

## .rework, why clean
if the human wants the local sweep, it is one command; no code depends on this choice.

## .confidence, why not higher
85%. the stone's text asks for the local run in plain words, and the repo rule does not name route stones.

## .where
stone 3.1, step 1

## .verdict
best-guessed; open for review.
