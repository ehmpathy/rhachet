# F88 — a rate spreads, always

- **fork**: a run past its `iron.cpu.rate` or `iron.disk.rate` is slowed to it. does it also strike?

  | option | for | against |
  |---|---|---|
  | (a) `excess: strike \| spread` beside `rate` | flat | ambiguous on disk, which has a `size` too |
  | (b) `excess` inside `rate`, `{ max, excess }` | can only mean the rate | a short form and a long form of one key |
  | (c) the choice as the key, `rate: { spread: … }` | shortest | two layers may each set the other key |
  | (d) spread, always | no new key | quiet: a loop shows only in a report |
  | (e) strike, always | loudest | jest, builds, and clones need inflated rates, so the rate guards naught |

- **taken**: (d), ruled by the wisher. (b) is the dream, once the ledger shows which mechs need it
- **what makes (d) less quiet**
  - the ledger's `spread` field: how long each run was slowed, per rate key
  - a run spread past its `time.wall` says so in its strike: `of which 41 s spread by iron.disk.rate`
  - `statistics` names the mechs spread the longest
- **rework**: clean — (b) is additive: the bare form keeps its sense
- **confidence**: 95% ruled; the three report lines are best guesses, 85%
- **where**: `[i008]`; `1.vision.domain.subdomain=budget.key.md`; `case=1`, `case=13`;
  `term=mech.budget.spread`; `.dream/v2026_12_28.feat.a-rate-may-strike-instead-of-spread.md`
- **supersedes**: closes fork 2 of F22, and q20
- **verdict**: ruled 2026-12-28 (S108)
