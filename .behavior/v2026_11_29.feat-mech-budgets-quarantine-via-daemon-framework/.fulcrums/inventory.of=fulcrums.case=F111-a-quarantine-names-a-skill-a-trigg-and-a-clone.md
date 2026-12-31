# F111 — a quarantine names a skill, a trigg, and a clone

- **fork**: how a quarantine says what it covers. (a) one key per mech, `--mech <key>`; (b) three selectors, each
  optional: `--skill`, `--trigg`, `--clone`
- **taken**: (b), ruled by the wisher (S143). a quarantine may also be set by hand. each acts on one
  worktree, and only `--scope grove` reaches wider, ruled since (S155, S156, F120)

  ```sh
  # the skill, whatever runs it
  rhx roles mech quarantine set \
    --skill eco.burn \
    --reason 'burns a core for no result' \
    --mode apply

  # every skill on that stream
  rhx roles mech quarantine set \
    --trigg sock://github.events \
    --reason 'github resends each event' \
    --mode apply

  # the two together, for one clone
  rhx roles mech quarantine set \
    --skill eco.burn \
    --trigg cron://PT1H \
    --clone @:driver \
    --reason 'this clone tunes it now' \
    --mode apply
  ```

- **best-guessed within it**

  | point | guess | confidence | why |
  |---|---|---|---|
  | a selector left out | all of them; `--skill` or `--trigg` is required | 95% | one with neither would stop every mech |
  | what three strikes set | that skill on that trigg, in the worktree they happened in, for all its clones; a strike on an event for one clone, for that clone alone | 90% | as ruled (S141); an event for a clone is apart (`[i018]`, F121) |
  | what a `del` lifts | every quarantine inside what it names: `del --skill x` lifts x on each trigg and clone, in its worktree | 95% | as ruled (S141) |
  | a `del` inside a wider quarantine | lifts naught, exit 2, and names the wider one with its `del` | 85% | half a lift would read as a whole one |
  | the trigg of a direct call | `call` | 85% | each run has one, so each may be picked |
  | `--reason` on a `set` | required, and shown at each refused call | 90% | no strike explains it |
  | who may set one | any actor, as with a `del` | 80% | no human in the loop |
  | a safety hook, quarantined by hand | denies, as one quarantined by strikes (F8) | 85% | a quarantine never opens a gate |
  | a clone gone | its quarantines go with it | 85% | they cover no one |
  | the other verbs | `cost`, `ledger`, and `statistics` take the same selectors, and `--mech` goes; they read this worktree, and `--scope grove` reads the box (F122) | 90% | one way to say which |

- **rework**: clean — flags and one marker shape, unbuilt
- **confidence**: 95% for the selectors; 80–95% for the table
- **where**: the yield, points 3 and 5, `.the verbs`; `[i009]`, `g003`, `g004`; `case=8`
- **verdict**: ruled 2026-12-29 (S143); the table best-guessed
