# F101 — the docs part into skills, triggs, and budget

- **fork**: how `roles.mech` parts its briefs, constraints, and terms. (a) nine peers under `roles.mech`; (b) skills
  and triggs alone; (c) skills, triggs, and budget
- **taken**: (c). the wisher asked for skill apart from trigg (S121), and named budget as the other half of the
  behavior (S120). a budget caps skills and triggs alike, so it sits beside both

  ```
  roles.mech                              what every mech shares
  roles.mech.skills                       the work
  roles.mech.triggs                       what every trigg shares: the frame, the install
  roles.mech.triggs.{hooks,crons,socks,keeps}
  roles.mech.budget.{layer,key}           how a budget is declared
  roles.mech.budget.{ledger,report}       how a cost is observed
  roles.mech.budget.{watch,strike,quarantine}   how a budget is enforced
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | a rule both halves need | at `roles.mech` | one home per rule |
  | the terms | `mech.trigg.sock`, `mech.trigg.cron`, `mech.budget.strike`, `mech.budget.spread` | a term names its whole ancestry |
  | the cli | it nests the same way, with no flat form: `rhx roles triggs socks`, `rhx roles skills keepers` (ruled, S155) | one shape to learn |

- **rework**: clean — paths alone; old to new sits in `archive/index.of=partition.v2026_12_29.tsv`
- **confidence**: 90%
- **where**: `1.vision.domain._.md`; `constraints/`; `briefs/behavior/domain=roles.mech*/`; `domain.terms/`
- **verdict**: the split ruled 2026-12-29 (S121); budget as the third part best-guessed
