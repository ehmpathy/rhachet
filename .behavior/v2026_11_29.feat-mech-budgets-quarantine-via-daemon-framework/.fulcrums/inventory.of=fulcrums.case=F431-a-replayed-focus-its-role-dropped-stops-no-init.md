---
disputes: mech-test-intent/i001/blocker.4, mech-test-intent/i001/blocker.10, mech-test-intent/i001/blocker.11
rework: clean
revoke: two-way
confidence: 88%
---

# F431: a replayed focus that its role dropped stops no init

- **the fork**: `prepare:rhachet` runs `rhachet init --roles mechanic::gone` at each install. once a release of `mechanic` drops `gone`, that exits 2, so each install and each init of the repo is blocked by a role's change
- **taken**: a subject that the `prepare:rhachet` entry of the root `package.json` names, for that role, is spared. init goes on, exit 0; the role is left out of the boot, its hooks stay, and stderr names it with its fix. a subject the entry doesn't name was typed just now, and is still refused, exit 2, before any write
- **weighed**: `npm_lifecycle_event`, but it is absent where a person runs the line by hand, and present in any other install hook. and to spare each undeclared focus, but then a typo leaves the role out of the boot at exit 0
- **its limit**: a line kept elsewhere, in a `postinstall` or in the `package.json` of a package below the root, is not read, so its dropped focus is still refused. a typo that was once put in the replay by hand is spared, and told
- **the enroll half**: F435
- **confidence**: 88%, since the entry is the one place `--prep` writes
- **where**: `assertInitRoleFociDeclared`, `getAllRoleFociOfPrepareRhachet`
- **verdict**: null
- relevant: no. F431 spares the `prepare:rhachet` replay and still refuses a typed focus, which is what `assertInitRoleFociDeclared.integration.test.ts` pins.
- baseless: no. read `assertRoleFocusDeclared` (its `focusFrom` is `typed | recorded`, and the `typed.init` arm is gone) and the new suite with its [case1] [t1] and [case2].
- reckless: no. a test is restored by one edit, and the typed refusal stays asserted.
- orphaned: no. none, the replay half of the old hint is asserted in `assertRoleFocusDeclared` [t2] and its snapshot.
