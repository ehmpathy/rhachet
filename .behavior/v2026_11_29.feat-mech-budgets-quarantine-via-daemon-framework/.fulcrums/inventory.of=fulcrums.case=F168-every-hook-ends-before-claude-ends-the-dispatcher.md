# F168 — every hook ends before claude would end the dispatcher

- **amended by F248**: at a stop, `mech notices` runs once the hooks are done, and shares one `hookAidWait` with `mech words`
- **amended by F242**: no third word. claude is told 10 min and 5 s for each event, and the dispatcher reads its own limit off its manifest
- **amended by F184**: `--by`, a time, is `--within`, a span
- **amended by**: F204, a watchdog ends a gate that is itself stuck
- **widened 2026-12-30, from a peer review**: rhachet's own programs that the dispatcher waits on end within `hookAidWait`, 3 s each. one that doesn't answer leaves
  the denial as it is

- **fork**: a hook hangs, and no budget reaches it. today the dispatcher's watchdog ends it at its declared `timeout`. with a gate, who does?
  - (a) no one, until claude ends the whole dispatcher at its own limit: a peer guard's denial is lost, and the call goes through
  - (b) the gate, by two clocks that are no budget and strike no one
- **taken**: (b)

  | clock | whose | counts from | past it |
  |---|---|---|---|
  | `--timeout` | a hook under `hooks.onBrain`: what it declared | its `go` | ended, reads as a timeout does today |
  | `--by` | every hook: what claude was told for this event, less 5 s | the dispatcher's own start, a wait for room included | ended, unstruck; a guard under `triggs` denies |

- **where `--by` comes from**: the settings file has the dispatcher's command and claude's timeout side by side, so the command carries that
  same figure as its third word. claude reads both in one read, so the two never differ, even for a clone that was up before an init
- **a wall raised past it** binds at once up to `--by`. to have the rest it needs an init, and the line that ends it says so
- **and the settler**: the verdict goes out the moment the run is gone, before the strike is written. the dispatcher waits 1 s at most for the
  words that go with it; the verdict alone decides
- **amends**: F143, "a hook with no `time.wall` … the brain's own 60 s still ends it"
- **rework**: clean — two args of the gate, one word in a command
- **confidence**: 90%
- **where**: blueprint, contracts 8, 18, and codepath b; usecases 8 and 18; `[i016]`
- **verdict**: best-guessed 2026-12-30, from a peer review
