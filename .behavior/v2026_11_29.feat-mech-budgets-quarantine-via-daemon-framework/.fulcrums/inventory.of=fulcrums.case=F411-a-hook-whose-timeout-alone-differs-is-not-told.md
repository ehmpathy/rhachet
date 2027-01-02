---
rework: clean
revoke: two-way
---

# F411: a hook whose timeout alone differs is not told as one that isn't installed

- **the fork**: a hook that a role declares is in the dispatcher's manifest, with another timeout. is it installed
- **taken**: yes. it runs, so no stop is refused for it
- **weighed**: to tell it would refuse the stop of every clone after a small edit of a role, for a hook that does its work
- **its limit**: a timeout that was made longer has no effect until the next `rhx init --hooks`, and no one says so
- **confidence**: 80%
- **where**: `src/domain.operations/mech/notices/getAllMechHooksNotInstalled.ts`
- **verdict**: null
