# F113 — what else differs by kind with no cause

- **fork**: a hook had a bare name where a cron and a sock had a uri, and no check caught it. what else differs from its
  peers? each kind was set beside each question, 2026-12-29:

  | | skill | hook | cron | sock | keep |
  |---|---|---|---|---|---|
  | address | `skill://` | **was bare**, now `hook://` | `cron://` | `sock://` | **was bare** (F112) |
  | `source` | — | an address | a command that gets its ticks | a command that gets its events | **a reason** (F112) |
  | `rhx get <address>` | **none** | **none** | ✓ | ✓ | **none** |
  | its budget, in `mech.yml` | `skills.<name>.budget` | `budget` | `budget` | `budget` | `budget` |
  | its budget, in the build | **`skills.budgets.<name>`** | `budget` | `budget` | `budget` | `budget` |
  | on stdin | what its caller pipes | the brain's own json | the event line | the event line | — |

- **to repair**

  | # | the misfit | the repair | confidence |
  |---|---|---|---|
  | 1 | a keep's address and `source` | F112 | 65% |
  | 2 | `rhx get` answers two kinds of five | all five: what it runs, its last outcome, its quarantines | 90% |
  | 3 | the build says `skills.budgets.<name>`, `mech.yml` says `skills.<name>.budget`; and `allow.scheduler` has no place in the build | one shape in both: `<name>: { budget, allow }` | 85% |
  | 4 | `rhx init --mechs` takes only triggs, and no skill | `--triggs hooks,crons,socks` | 85% |
  | 5 | a run's record says what ran it four times: `kind`, `invoker`, `wake`, `trigg` | `trigg` alone; `clone` is null for a human | 85% |
  | 6 | `quarantine set --why`, beside `reason` in every declaration | `--reason` | 95% |
  | 7 | `--since 24h`, `7d`, beside `'PT1H'` everywhere else | `--since PT24H`, `P7D` | 90% |
  | 8 | `statistics --by clone\|mech\|role`, though the selectors are skill, trigg, clone | `--by skill\|trigg\|clone\|role` | 95% |
  | 9 | `allow.scheduler` needs a `what` and a `reason`; a keep dropped its `what` (F87) | `reason` alone | 75% |

- **ruled**, 2026-12-29 (S147)
  - 2, 3, 6, 7, 8: yes, as proposed
  - 4, no: `--mechs` stays, since a later `rhx init` may leave skills out too, to install briefs alone
  - 5: three fields, `skill`, `trigg`, `clone`
  - 9: `allow.scheduler` goes whole; the refusal stays, and names a cron (F26)
  - 1: open, in F112

- **differs for a cause, so left**
  - a hook's `source` is the address alone, not a command: a brain event exists only as it fires, so no command could
    print it later
  - a hook reads the brain's own json on stdin: every published hook reads it so
  - a call while a run lives: a skill is refused and struck, a cron tick skipped, a sock's event kept, a keep's call
    exits 0. each fits who waits (F57)
  - `call` is a bare word: a direct call has no trigg
  - `budget.tokens: 5000` has no unit: every published `boot.yml` says it so
  - `ledger` and `quarantine` each name two things, a run's and an event's; each is always said with its qualifier
- **rework**: clean — none is built
- **where**: the root catalog; `g001`, `g004`, `g005`; the yield, points 0 and 7, `.the verbs`; the skill catalog
- **verdict**: eight of nine ruled (S147); a keep's is F112
