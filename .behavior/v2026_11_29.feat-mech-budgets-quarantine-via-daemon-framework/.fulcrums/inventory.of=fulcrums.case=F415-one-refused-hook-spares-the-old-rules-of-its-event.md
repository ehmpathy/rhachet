---
rework: clean
revoke: two-way
---

# F415: one hook refused, and each rule its role had for that event stays

- **the fork**: a role's new version has a hook that won't render. which of its installed rules is the one that hook replaces? no rule names the entry it came from
- **taken**: each rule that role had for that event stays, and its sound new ones go in beside them
- **weighed**: match by command: a changed command is the usual case, so the guard would be dropped just when it changed
- **its limit**: a guard may run twice, old and new, until the hook is mended
- **confidence**: 85%. a guard that runs twice costs time; one that is gone costs the guard
- **where**: `brains/getOneRoleHookChanges.ts`
- **verdict**: null
