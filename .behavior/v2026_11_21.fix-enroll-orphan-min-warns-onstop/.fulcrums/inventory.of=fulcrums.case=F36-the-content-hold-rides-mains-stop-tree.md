# F36 — the content hold rides main's stop tree

- **fork**: on the rebase over #846, keep this branch's thrown `ConstraintError` refusal at the stop; or fold the content defects into main's hold: one tree, `process.exitCode = 2`, no throw
- **taken**: fold. owned content defects are a fourth hold fact beside budget, mod drift and mod faults. their readout joins the one tree (`asTreesUnderOneRoot`). linked defects warn in the released path, and share one `systemMessage` reply with the boot drift notice (`asHookNoticeReply`)
- **why**:
  - one stop, one frame: a clone reads one hold, never a tree plus a thrown copy of the same facts
  - main's hold already names who fixes each row; a throw would add a stack-trace shape to a gate main made legible
  - an owned defect still holds every stop, held or not (F25); only main's mod faults read `isStopHeld`
- **also**: a mod whose `of:` names an owned role is skipped whole on main, so its role stays in the roster, tagged `[~] modded, refused`. the F18 notice ("absent from the roster") retires; the content scan still names the role's own defects
- **bound**: no defect kind, owner rule or receipt row changes. the boot dup `asPathsSorted` folds into `mods/asPathsSorted`
- **rework**: clean. the hold body in `invokeRolesCost.ts`, and the stop snaps
- **confidence**: 85%
- **where**: rebase onto main 25ef1c4e, commit 1/3
- **verdict**: open
