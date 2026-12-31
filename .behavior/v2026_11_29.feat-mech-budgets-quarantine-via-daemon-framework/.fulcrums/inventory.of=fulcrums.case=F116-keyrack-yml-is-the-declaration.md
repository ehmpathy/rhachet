# F116 — `keyrack.yml` is the declaration that a role uses the keyrack daemon

- **fork**: a role that reads keys needs the daemon. (a) it declares a keep for it (F104); (b) its `keyrack.yml` already
  says it reads keys, so it declares no more
- **taken**: (b). rhachet starts the daemon in a box of its own, outside the caller's run, under a budget rhachet ships
- **what follows**
  - no role writes a keeper, a `budget`, or a `reason` for keyrack
  - `[i010]` says so
  - a run's first `rhx keyrack unlock` starts the daemon through rhachet, so it never lands in the run's node
  - a fault of the daemon never blocks `rhx init`, `rhx enroll`, or a brain's boot
- **rework**: clean for roles; the start of the daemon moves inside rhachet
- **confidence**: 75%
- **where**: F104, F112; the yield, `.rollout`; `[i010]`
- **supersedes**: F104's role-side declaration
- **verdict**: set aside by the wisher, 2026-12-29 (S156): keyrack is out of this work, and its daemon stays as it is today.
  a later behavior starts from here
