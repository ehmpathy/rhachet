# F143 — the exit codes and streams of a watched run

- **amended by F304**: a plain command has a gate and each key too, an `iron.disk` one by `gate start` as for a skill
- **amended by F194**: a skill's stderr is in no file; the gate reads it, and writes its last MiB once the run is over

- **fork**: five small choices the vision leaves open, each a value the gate is told or a stream it leaves alone
- **taken**

  | the point | guess | why |
  |---|---|---|
  | a run ended by a signal it did not get from us | exit `128 + n`, where today's code gives 1 | a shell does the same, and a caller can tell a crash from a refusal |
  | a hook that is skipped (quarantined, or no room) | the dispatcher counts it as passed, and prints its one line on stderr | a crash code would show the brain an error where none is |
  | a skill's stderr | kept back until it ends, and dropped on exit 0, as today | to stream it would change what every skill of every role prints; rhachet's own lines go to the real stderr at once. it is kept in a file, not a pipe: `rhx` can't return while a process that a keeper left still has the pipe open |
  | a hook with no `time.wall` | no strike; the brain's own 60 s still ends it, as today | a limit exists only where someone wrote one |
  | an `iron.disk` key on a hook's skill | the rule is started, never joined | the write counter goes on only as a process starts |

- **rework**: clean — each is one value
- **confidence**: 75%
- **where**: `executeSkill.ts:71-89`; `bin/hooks.dispatch.sh`; `[i016]`
- **verdict**: best-guessed 2026-12-29. amended by F168: a hook with no `time.wall` is ended by its gate, just before claude would
