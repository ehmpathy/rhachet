---
rework: clean
revoke: two-way
disputes: repo-rules/i003/blocker.1
confidence: 85%
verdict: null
---
# F014 — the door names the three rebase verbs, as the wisher ruled in F003

- **the fork**: admit and tell `rhx git.branch.rebase (take|continue|abort)` from the framework's own door; or admit only `rhx init --hooks`
- **taken**: the wisher ruled the three verbs in (F003, ruled: amended). the door admits them only while a rebase is in progress, and tells them only then; out of a rebase it admits and tells `npx rhx init --hooks` alone
- **why**: a clone in a rebase that a conflict stopped can end it only with these verbs. to bar them locks the clone out of the one act that frees it. a rename by the supplier leaves a printed hint that names a dead command; the call of that command is refused by the shell as any absent command is, and the gate a clone meets stays the door's own cure call
- **reachable**: yes. a supplier renames a verb
- **rational**: no. the verbs are one paved skill set of one org, renamed in both places by one change
- **relevant**: no. the door's promise is that a clone can leave a stopped rebase; the wisher, who owns that promise, named these verbs as its means
- baseless: no. checked `bin/hooks.dispatch/door.sh`: the verbs pass only under `__rhx_door_in_rebase`; F003 records the verdict
- reckless: no. if wrong, the cost is a hint that names a renamed verb, a change one commit reverses
- orphaned: no. none, no repair is left for another repo
- **rework**: clean. one pattern and one tell line
- **revoke**: two-way
- **confidence**: 85%. the rule reads strictly; the wisher's verdict outranks it on the wisher's own promise
- **where**: `bin/hooks.dispatch/door.sh` `__rhx_door_admits`, `__rhx_door_tell`
- **verdict**: null
