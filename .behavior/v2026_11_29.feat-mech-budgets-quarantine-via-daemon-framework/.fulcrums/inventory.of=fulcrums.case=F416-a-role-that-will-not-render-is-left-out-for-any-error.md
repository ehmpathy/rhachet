---
disputes: mech-test-intent/i001/blocker.12
rework: clean
revoke: two-way
confidence: 90%
---

# F416: a role whose boot won't render is left out, for any error at all

- **the fork**: main rethrows a defect of our own code out of a boot render. does one still stop the brain?
- **taken**: no. any error leaves that role out of `boot.md`, which says so in its tail, and stderr says why. a focus on record whose subject is gone does the same
- **weighed**: rethrow a code defect alone: the brain would then not boot, and a clone is what mends it
- **its limit**: a defect of ours reads as that role's fault at first; its class and message are told whole
- **confidence**: 90%. enrollment is never blocked is the sponsor's own rule
- **where**: `boot/setBrainDirBoot.ts`, `boot/asRoleBootsSkippedLines.ts`
- **verdict**: null
- relevant: no. `[i020]` says no fault ever blocks an enrollment, so a role left out and named is the contract.
- baseless: no. read the new asserts: the skipped ref, its error class (`ConstraintError`), the other roles' briefs in `boot.md`, and a boot for a brain with no role rendered.
- reckless: no. a test is restored by one edit.
- orphaned: no. none, the skip is asserted by its ref, its class, and its fix.
