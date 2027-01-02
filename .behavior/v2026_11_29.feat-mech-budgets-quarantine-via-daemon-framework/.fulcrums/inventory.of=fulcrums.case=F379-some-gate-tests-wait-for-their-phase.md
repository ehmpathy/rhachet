---
rework: clean
revoke: two-way
---

# F379: which gate tests wait for a later phase, and how ci runs the rest

- **the fork:** the roadmap has all `gate.*` tests in phase 3, but some need what a later phase makes.
- **taken:** each of these moves to the phase that has its other half:

  | test | waits for | phase |
  |---|---|---|
  | `gate.net` | a settler, whose cpu is most of the cost | 4 |
  | `gate.stuck`, the watchdog over a stopped gate | the dispatcher, which has that watchdog | 5 |
  | `gate.clocks`, a peer's denial that stands | the dispatcher, which reads all its rules | 5 |
  | `gate.keyrack`, `gate.clone` | a daemon and a clone that leave the invocation's node | 5 |

  `--timeout` and `--within` themselves are in `gate.hook`, and a cap set below what is in use is in `gate.sums`.
- **ci:** one explicit shard for the tests that make cgroups, one test at a time, jest itself below the runner's user manager. two composite actions, `set-rust` and `set-user-manager`, so four jobs share one text. `npm run test:gate` runs the crate's own tests there, and its format.
- **confidence:** 93% on the moves; 70% that the runner lets a scope be made, as F141 has it: it is not run on one yet
- **where:** `.github/`, `jest.integration.shards.jsonc`, `package.json`; the roadmap's phases 3 to 5
- **verdict:** null
