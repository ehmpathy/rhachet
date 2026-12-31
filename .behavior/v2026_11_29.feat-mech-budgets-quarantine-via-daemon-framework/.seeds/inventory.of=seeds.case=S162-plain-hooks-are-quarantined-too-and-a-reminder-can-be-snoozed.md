# S162 — plain hooks are quarantined too, and a reminder can be snoozed

## .said

2026-12-30, on plain-command hooks under a trigg's cap:

> given we're the dispatcher of the hooks (i.e., those bash commands run from our rhx dispatcher), cant we still enforce
> the quarantine even against these plain commands? just instead of an `rhx <skill>` quarantined its now a `bash <skill>`?

on "tell each clone once of a quarantine set by hand":

> yeah, exactly.

on "quarantines set by strikes would still repeat every turn":

> and why every turn for quarantines set by strikes? maybe we should add a mechanism to snooze the onStop? e.g., what if
> they already put a delegate on the fix, they should be able to snooze the quarantine reminder (and be told how to) for
> that specific detainee for 15min or 30min. right?

## .settled

- a plain-command hook is struck and quarantined as an `rhx` one is
- a quarantine set by hand is told to each clone once
- the reminder of one quarantine can be snoozed, for 15 or 30 minutes, and the reminder itself says how

## .landed

- told once: F299, which supersedes F174; `[g003]`, blueprint contract 16, usecase 14, matrix 13, `case=9` [t1]
- the snooze: F300; `[g003]`, `[g004]`, `[i009]`, `[i016]`, blueprint contracts 10, 16, 17, and 20, usecases 7 and 14, matrices 6 and 13, `case=9` [t5], `define.strike-and-quarantine.md`
- plain-command hooks: F304, with S164; `[i002]`, `[i003]`, `[i009]`, `[i016]`, usecase 8, matrix 7, `case=5` [t4]
