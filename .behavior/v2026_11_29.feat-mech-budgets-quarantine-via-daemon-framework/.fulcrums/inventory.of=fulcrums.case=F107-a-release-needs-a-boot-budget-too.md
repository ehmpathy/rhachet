# F107 — a release needs its budgets, boot and mech

- **fork**: `rhx repo introspect`, which every role package runs in its build, is to refuse a role with no `mech.yml`.
  what of its `boot.yml`? (a) leave it; (b) refuse a role with no `boot.yml`; (c) refuse that, and a `boot.yml` with
  no `budget.tokens`
- **today**: no check. `assertRegistryWithinBudget` skips a role with no `boot.yml`, and one whose `boot.yml` sets no
  budget, so both ship unmeasured. a gate did exist: #336 refused a role with briefs or skills and no **boot hook**.
  #553 removed it when the boot moved into `CLAUDE.md`, since no role has a boot hook any more, and put no check on
  `boot.yml` in its place
- **measured 2026-12-29**, over the 14 published roles this repo links: all 14 ship a `boot.yml`; 5 of them set no
  budget (`playwright`, `deployer`, `observer`, `operator`, `enroller`). so (b) refuses none of them, and (c) five
- **taken**: (b), ruled, and it ships in this pr with the mech budgets: a budget no one must declare is a budget no one
  declares (S135). (c) and the mech budgets, ruled too (S144)

  | a role is refused at `rhx repo introspect` with | |
  |---|---|
  | no `boot.yml` | ruled (S135) |
  | a `boot.yml` with no `budget.tokens` | ruled (S144) |
  | a skill or a trigg, and no `budget.sum` and `budget.per` in its build | ruled (S144) |

- **the same fault elsewhere**: a `repo=.this` role, or a package's role in a repo that uses it, never fails an
  init. `define.who-a-fault-blocks.md` has the full table (`[i021]`)
- **who meets it**: the author, at their next build. a consumer only reads a notice
- **rework**: clean — one check in `introspect`, beside the five there now
- **where**: the yield, `.the outcome world` point 0 and `.rollout`; `g008`, `[i021]`
- **verdict**: ruled 2026-12-29 (S135, S144)
