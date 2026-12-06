# F32 — a cursor with no `kinds` reads the whole exchange

- **fork.** what a cursor declared with no `kinds` reads
  - (a) refused at build: `kinds` required
  - (b) the whole exchange, all four kinds
  - (c) `human` only, as the v1 default
- **taken.** (b). `kinds` narrows the exchange, so it is a filter, and the repo's filter term fixes
  an absent filter as the full set (`term=filter`). (c) would be a default that narrows, which that
  term names a scope change dressed as a flag. (a) is safe but forces ceremony on the commonest
  wide reader. `unknown` stays out of every declaration: it is the residual guard of the kind set,
  counted in `cursor get`, never streamed
- **rework.** clean: make `kinds` required, if the wisher prefers (a)
- **confidence.** 85%: (a) is a defensible pit of success too
- **where.** `g001`; `term=filter`; `term=kind` (the residual member)
- **verdict.** open
