# F33 — a keep is its own mech: one `keep:` mech, named by each launcher

- **fork**: where a long-lived process outside the framework is declared, given that several mechs
  may start the same one. (a) inside the launcher's own `budget`; (b) nested per launcher, as
  `allow.keep: { what, why, budget }`; (c) a fifth section, `keep:`, peer of `skill:`, `hook:`,
  `cron:`, `sock:`, with `what`, `why`, and `budget`; each launcher names it, `allow.keep: [<slug>]`.
  a launcher is any run — a skill, hook, cron, or sock run — whose mech names the keep; the
  invoker that adopts the leftover is `rhx`, `brain.hooks.dispatch`, or the supervisor
- **taken**: (c), ruled by the wisher (2026-11-30). under (a) a kept copy fills the launcher's own
  `proc.live`, so the launcher is refused while its daemon lives; under (b) two launchers of one
  daemon declare it twice, and their two `proc.live` caps let two copies live. under (c) the keep
  is declared once and has one node, so `proc.live` caps its copies across every launcher
- **who is struck**
  - a launcher whose leftover would pass the keep's `proc.live`: the launcher, on key `proc.live` of the keep; the
    second copy is killed and the live copy named
  - a kept process past the keep's kernel caps: the keep, never a launcher; three strikes
    quarantine the keep
  - while the keep is quarantined, a launcher's match is killed at its exit; the launcher is told,
    unstruck
- **what a keep budget may name**: the kernel caps only — `pute.cores`, `pute.ram`, `proc.pids`,
  `proc.live`. `time.wall` and `pute.cpu` are refused there: a kept process has no run to measure
- **what rhachet never does**: start a keep. a keep has no `run:`; only a launcher run starts it
- **rework**: clean — a section and a reference
- **confidence**: 85%
- **where**: yield point 1, point 4, the `mech.yml` example; `case=7`, `case=14` [t0]; `i010`; `g001`
- **verdict**: the fifth section ruled (2026-11-30). superseded in part by F87: no invoker adopts a
  leftover; a keep starts by `<its invoke>`, so an extra copy never starts and no launcher is struck
  for one. `what` and `allow.keep` go. a keep's own breach still strikes the keep
