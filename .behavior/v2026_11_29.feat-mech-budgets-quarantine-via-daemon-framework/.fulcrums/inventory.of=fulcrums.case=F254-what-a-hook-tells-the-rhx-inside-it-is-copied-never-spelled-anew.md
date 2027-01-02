# F254 — what a hook tells the `rhx` inside it is copied, never spelled anew

- **amended by F326**: `stopped` is written by the gate, which is outside any fence
- **amended by F267**: the hook's lines are in the env, no longer in a file of that dir
- **amended by F263**: the dispatcher removes that dir as it exits; `timedout` is made with it, and the gate has it open
- **amended by F259**: the run is over with that shell only where the hook ran out of time
- **fork**: F246's private file had a format of its own, written in bash and read in typescript, with no word on how a tab in a call is escaped. and it didn't say when the hook's time is over: the dispatcher ends the shell it forked and no child of it, so the `rhx` in there goes on, with its
  place in a width
  - (a) declare that format, with a case list for both sides, and add how long is left
  - (b) have no format: a small dir, each file of it in a form there is
- **taken**: (b). `RHACHET_MECH_HOOK` names a dir of this one call:
  - `rule`: that hook's lines of the manifest, byte for byte. typescript reads them by `asHookDispatchRulesFromManifestText`, as it reads the manifest
  - `shell`: the pid of the hook's shell
  - `stopped`: one line per `rhx` in it that rhachet stopped, the gate's own word of contract 8
- **the hook's shell is a caller too**: the gate gets its pid by `--under`, and as that shell is gone, does what it does where its caller is gone: a run that a budget reaches is ended, `interrupted`, unstruck, and its place is free. one with no budget goes on, as today
- **not taken**: a span, by `--within`. it would end a run that no budget reaches, which goes on today, and a span can't say when it began
- **the rung**: eliminate the format; reuse the rule for a caller that is gone
- **amends**: F246
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 8, 11, and 20, codepaths a and b
- **verdict**: best-guessed 2026-12-30, from a peer review
