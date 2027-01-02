# F300 — the reminder of a quarantine can be snoozed

- **fork**: a clone has put someone on the fix, and each turn's first stop refuses it all the same, till the `del`
- **taken**: a verb that quiets that one reminder for a while, ruled in kind by the wisher; the stop's own text ends with it, filled in

  ```
  rhx roles mech quarantine snooze --skill <s> [--trigg <t>] --for PT15M --why '<who is on it>'
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | how long | `PT15M` where left out, `PT30M` at most; more exits 2, and says to snooze again later | a long one is a quarantine no one remembers |
  | `--why` | required | the next clone reads who is on it |
  | plan or act | acts at once | it changes no run, and lapses by itself |
  | whom it quiets | the stop of every clone of this worktree, for that quarantine alone, one of the whole grove too | one of them is at work on it |
  | a boot, and `quarantine get` | still name it, with "snoozed till `<time>` by `<who>`: `<why>`" | a new clone should know |
  | the skill | stays quarantined; each call of it is refused as ever | it is the reminder that sleeps |
  | as it lapses | the next stop tells it once, in that same turn too; then each turn's first stop, as before | so its `until` is part of what the notice is about |
  | a `del`; a new quarantine after it | drops it; an older snooze counts no more | it was about the one before |
  | none there to snooze | exit 2 | as a `del` of none |
  | one that can't be read | not snoozed | told once too often is the safe side |

- **how**: one small file beside the marker, one json line, per worktree. the last write wins, with no lock: two that snooze at once both mean the same
- it snoozes a quarantine, and no other notice: a fault, an event that failed, or a strike each has a cure to run now
- it passes a guard that broke, as `get` and `del` do: the stop prints it, so it must run
- **the rung**: add. a `del` would lift the brake, and no `del` leaves only the noise
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 10, 16, 17, 18, and 20; `[g004]`; the vision's verbs; usecases 7, 14; matrices 6, 13; `define.strike-and-quarantine.md`
- **verdict**: the kind ruled 2026-12-30; the table best-guessed
