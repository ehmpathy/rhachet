# F230 — a role with a fault keeps what it last had

- **amended 2026-12-30, by a peer review**: the check that layers fit together judges the lines about to be written, the kept ones too. so a typo in the one role with a disk key never takes the repo's disk sum away
- **amended by F252**: a role whose package names a `mech.yml`, with no link to it here, is `unread` too; and a bare init is what cures a link
- **amended by F247**: it isn't only kept from removal: no older declaration changes it either, till the role is read whole again
- **amended by F243**: `gone` is asked of what the repo wants, never of the dir alone; and a role with no `mech.yml` loses the hooks it no longer declares, as today
- **fork**: a typo makes a role's `mech.yml`, or a mod of it, unreadable. an init runs, as each `npm install` now does. what of the guards, keepers, and budgets that file gave until then?
  - (a) read it as a role with none: the hook sync deletes its guards, and its keeper is ended and struck as a plain skill
  - (b) have each reader make its own exception, as F216 did for units and events: the two readers it did not name are how (a) came about
  - (c) one answer for all, `read`, `unread`, or `gone`; and while a role isn't well read, whatever its fault drops stays as the last compile had it
- **taken**: (c)
  - `getOneRoleMechStatus` is asked by the compile, the hook sync, `syncMechUnits`, and init's cleanup of keepers and events. only `gone` lets any of them take a part away
  - the compile copies from the flat file it is about to replace: all of the role's lines where a whole file of it, or a mod of it, is `unread`; where one entry or one
    keeper alone is at fault, each entry and each keeper that the new file no longer shows, since no one can tell which of them the broken one was. the fault beside them says "what it last had, till it is fixed"
  - the repo's own file is under the same rule: where `.agent/budget.mech.yml` won't parse, its last defaults, maximums, and sum stay. else a slip in a storm would lift every cap at once
  - the status is of the role's file alone. a package that won't load is a second fact, which the hook sync has today in the errors of its own discovery: its author stays on the list, so its hooks are not pruned. the compile runs
    before each skill, and never loads a package
  - a role with no `mech.yml` is `none`, no fault, and no reason to prune its older hooks
  - a role that was never read here has no last lines. it is under the repo's budget, as F119 and usecase 15 have it, and the fault says so
  - a clone of an actor that has no manifest yet takes such a role's rules from the repo actor's. where there is none either, enroll names the role, and boots
- **what it is not**: a value with a typo still has no limit for that one key, by that layer (F119). a budget that is wrong must never end a run; a guard or a keeper that is wrong must never go away
- **the rung**: reuse, of the last flat file and of F216's own test, now one operation. no new file
- **amends**: usecase 15, "its skills run under the repo's budget"; F138, F142, F216
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 5, 7, 13; codepath f; usecase 15; `[i016]`, `[i020]`
- **verdict**: best-guessed 2026-12-30, from a peer review
