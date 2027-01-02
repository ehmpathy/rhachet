---
disputes: mech-test-intent/i001/blocker.10, mech-test-intent/i001/blocker.14
rework: clean
revoke: two-way
confidence: 92%
---

# F435: only a typed focus is refused at an enroll

- **the fork**: an enroll refused each focus its role doesn't declare, exit 2: one just typed, and one the repo's record has from before. it also refused a focus of a role whose `boot.yml` won't parse. each of the last two is a role's fault, and it blocked the one clone that could mend it
- **taken**: a focus typed on this enroll, for a role whose spec can be read, is still refused before any write. each other goes on, exit 0: the brain boots, the role is left out of `boot.md`, and stderr and the boot both name it with its fix. an init judges by the same reader
- **weighed**: to boot the role whole in place of a focus it dropped. but a whole role may cost far more tokens than was chosen, with no word asked
- **its limit**: a typo typed for a role that broke too isn't caught till the role is mended
- **confidence**: 92%, since the rule leaves no room; what is less sure is whole or left out
- **where**: `assertRoleFociDeclared`, `assertInitRoleFociDeclared`, `getAllRoleBootSpecsReadable`; `enroll.focus` cases 6 and 8
- **verdict**: null
- relevant: no. `[i020]` says no fault ever blocks an enrollment, and a recorded focus that its role dropped is the role's fault.
- baseless: no. read `assertRoleFociDeclared`, `assertRoleFocusDeclared` [t2], and `enroll.focus` [case8], which asserts the recorded hint on stderr.
- reckless: no. the typed refusals stay in [t1] and [t2], and a test is restored by one edit.
- orphaned: no. none, the typed refusals and the recorded hint are still asserted.
