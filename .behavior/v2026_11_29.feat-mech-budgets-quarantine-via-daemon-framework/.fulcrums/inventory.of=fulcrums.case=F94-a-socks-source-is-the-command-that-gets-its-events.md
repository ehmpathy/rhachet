# F94 — a sock's `source` is the command that gets its events

- **fork**: how a sock names its source. (a) a bare name, `github.events`; (b) a labeled name,
  `{ sock: 'github.events' }`; (c) the literal command that gets the same events
- **taken**: (c), ruled by the wisher (S114):

  ```ts
  source: 'rhx get sock://github.events --output echo',
  ```

- **why**: a name must be explained; a command is tried. it prints what the skill receives, so source and
  invoke join as one pipe that replays an event by hand (`rule.require.literal-commands-in-declarations`)
- **what it is not**: a command rhachet runs. rhachet takes the sock's name from it; the os wakes the sock once
  per new event. naught polls
- **the outputs of `get`**, ruled (S114): `--output tree|json|echo`

  | output | prints |
  |---|---|
  | `tree`, the default | each event's status, for a human |
  | `json` | the same status, for a program |
  | `echo` | the event itself, one per line, byte for byte as a skill reads it on stdin |

- **`--output echo` is required in a `source`**, ruled (S114): one with none, or with another output, is refused
  where authored. a sock that picks its own format is not offered yet
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | the flag's name | `--output`, as on `rhx clone` and `rhx actor` | one word for one concept |
  | the default never shifts with a pipe | `tree`, always | the source says `echo` out loud, so no guess is owed |
  | other flags in a `source` | `--limit <n>` is allowed, and caps the events one run takes (F99). refused: `--exid`, `--kind`, `--for-tree`, `--for-clone` | a declaration takes every new event set for whoever registered it; `filter` picks kinds |
  | `--kind <regex>` and `--limit <n>` on `get` by hand | `--kind` reads as `filter.what` does; `--limit 1` is the latest; `echo` prints the oldest of them first | a replay runs in the order events arrived |
  | an event two socks matched | `echo` prints it once | it is one event |
  | an `--exid` not in the ledger, under `echo` | prints naught, exit 2 | a replay of no event must not pass |

- **rework**: clean — no sock exists yet
- **confidence**: 95% for the command and its outputs; 80% for the table
- **where**: the yield, points 0 and `.the verbs`; `g007`; `term=mech.trigg.source`; the sock catalog; each
  sock sample
- **supersedes**: F90 in part (`source` as a bare name)
- **verdict**: ruled 2026-12-29 (S114); the table best-guessed
