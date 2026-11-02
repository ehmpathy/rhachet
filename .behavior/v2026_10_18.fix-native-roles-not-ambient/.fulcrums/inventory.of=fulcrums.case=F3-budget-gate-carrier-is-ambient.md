# F3: the budget hook is attributed to `role=any`

- **what it is** — rhachet adds one hook of its own for `.this` roles: an onStop check
  (`roles cost --all --when hook.onStop`), armed when any `.this` `boot.yml` declares `budget.tokens`. it
  checks every budget in the repo at once, but is written into the repo actor's `settings.of.repo.json`
  once, under one author: today `repo=.this/role=<the first budgeted role, alphabetically>`
- **why it must move** — a bare enroll refuses a hook whose author role it does not hold (requirement
  case 9). a budgeted lens that sorts before `any` (`role=alpha`) would be the author, and every bare
  `claude` would be refused
- **the fork** — (a) the first budgeted ambient role; (b) `any`, whenever `any` is budgeted, else the
  first budgeted ambient role; (c) as today
- **taken** — (b). init already findserts a budget into `role=any/boot.yml` whenever `role=any` exists
  (`findsertRepoThisRoleAnyBootGuard`), so in every repo with `any` the author is `any`, which is always
  ambient. the fallback covers a repo without `role=any`
- **what the first draft got wrong** — it said a lens-only budget would go unchecked. the check runs
  `--all`, so one hook covers every budget, lenses' included
- **rework** — clean. one pick in `getAllRepoThisRolesWithHooks`
- **confidence** — 90%. this repo is unchanged: `any` already carries the hook
- **verdict** — owed
