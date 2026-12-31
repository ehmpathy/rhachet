# F12 — a process past its run lives in the framework or a declared keep; else it is an orphan

- **fork**: how to treat a process a run leaves alive at its exit, and how the three
  extant role daemons (`git.pull.watch.daemon.sh` in rhachet-roles-ehmpathy mechanic,
  `phone.daemon` in rhachet-roles-bhuild dispatcher, `route.reminder.daemon` in rhachet-roles-bhrain
  driver) cross over. (a) the framework is the only path; every leftover is killed and struck;
  (b) the framework is recommended; a mech may keep a process past its run if it declares
  `allow.keep` with a `what`, a `why`, and the keep's own `budget`; any run — a skill, hook, cron,
  or sock run — whose mech names a keep may start it, and `rhx`, `brain.hooks.dispatch`, or the
  supervisor adopts it
- **taken**: (b), ruled by the wisher (2026-11-30). the find is the run's cgroup node at exit, never a
  read of skill text. a declared keep moves to a keep node under its own kernel caps (F33); an
  undeclared leftover is killed and struck `orphan`. the three role daemons may declare a keep in
  their own repo, or move to a `cron:` / `sock:` mech; until either lands, each is killed and
  struck at the end of the skill that starts it (the caught dream)
- **rework**: clean — the find is one check inside the invoker; the rollout is a release plan
- **confidence**: 85% — the find is exact by cgroup (F21)
- **scope note**: rhachet's own core daemons (the keyrack daemon, clone sockets) are rhachet itself,
  started by core commands, not role mechs; the run gate does not start them
- **where**: yield point 4, `.rollout`; `case=7`, `case=14`; `i010`
- **verdict**: the text gate ruled out (2026-11-29); the declared keep ruled (2026-11-30)
- **superseded** (S153): `allow.keep` is gone; a skill that leaves a process alive is a keeper (`keeper: { reason }`, F112),
  and its kept process lands in the keeper's box
