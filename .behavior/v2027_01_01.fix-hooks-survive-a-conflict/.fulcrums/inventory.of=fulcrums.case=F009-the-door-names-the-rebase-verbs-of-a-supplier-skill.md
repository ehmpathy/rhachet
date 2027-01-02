---
rework: clean
revoke: two-way
disputes: repo-rules/i001/blocker.3
confidence: 85%
verdict: null
---
# F009 — the door names the three rebase verbs of a supplier skill

- **the fork**: admit and tell `rhx git.branch.rebase (take|continue|abort)`, a skill of the mechanic role, from the framework's own door; or admit only the framework's own `rhx init --hooks`
- **taken**: the door keeps the three verbs, and names them only while a rebase is in progress (`__rhx_door_in_rebase`). out of a rebase the door admits and tells `npx rhx init --hooks` alone
- **why**: the wisher ruled that the three rebase verbs stand as drawn (F003). a rebase that a conflict stopped needs its verbs to end, and a clone that cannot run them stays locked out. the reviewer's rule is right that a supplier could rename them; the door then admits a dead command, which refuses the call no more than any absent command does, and the tell is a printed hint, never a gate
- **reachable**: yes. a supplier renames the verbs
- **rational**: no. the verbs are one paved skill set in every repo that runs this framework, and a rename is a change the same org makes in both places
- **relevant**: no. the door's promise is that a clone can leave a stopped rebase; it breaks no line of the wish
- **rework**: clean. one regex and one tell line
- **revoke**: two-way
- **confidence**: 85%. the rule reads strictly; the wisher's verdict outranks it here
- baseless: no. checked in `bin/hooks.dispatch/door.sh`: the verbs are admitted only under `__rhx_door_in_rebase`, and F003 records the wisher's verdict
- reckless: no. if wrong, the cost is a printed hint that names a renamed verb, a change one commit reverses
- orphaned: no. none, the wisher ruled the verbs in F003, and no repair is left for another repo
- **where**: `bin/hooks.dispatch/door.sh` `__rhx_door_admits`, `__rhx_door_tell`
- **verdict**: null
