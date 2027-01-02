# requirement: enrollment is never blocked

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- no fault in a role, a mod, a `mech.yml`, or the box blocks `rhx init`, `rhx enroll`, or a brain's boot
- the broken part is skipped, and all the rest installs. the part is the smallest that is broken: one budget value, one
  trigg, one mod ([requirement 41](./inventory.of=requirements.case=41.who-a-roles-fault-blocks.md)). the skip names the
  part and its fix, on init, on enroll, and in the boot
- the stop refuses the first stop of each turn, and names each fault with its fix, until it's fixed. a stop claude
  already refused once passes, so a fault no clone can fix never loops it
- a fix clears the next stop, with no new enroll
- a box with no delegated cgroup (ci, a container, an ssh login) blocks none of the three: `rhx init --mechs crons` there
  exits 0, and the crons are skipped and named

why: a clone is what fixes the fault. block its enrollment, and only a human can (`rule.forbid.blocks-on-enrollment`).

## .clamp

| fault | clamp |
|---|---|
| a mod | shipped in #846 (v1.55.1): `getOneRoleModVerdict.ts`, `getAllRoleModFaultsOfRepo.ts`, `invokeRolesCostForHook` in `invokeRolesCost.ts` |
| a `mech.yml`, the repo's `.agent/budget.mech.yml`, a trigg, an absent timer or cgroup | owed, on the same stop sweep |
| a role package that's absent or won't link | owed, in the mech budgets pr: `rhx init` still exits 1 (`src/contract/cli/invokeInit.ts`, `hasErrors`) |

## .proof

| fault | test |
|---|---|
| a mod | `blackbox/cli/enroll.mods.integration.test.ts`, `init.mods.acceptance.test.ts`, `roles.mods.acceptance.test.ts`, on main |
| the rest | owed. per fault: init, enroll, and a boot each exit 0, the sound parts install, the skip names the fix, and the stop refuses once per turn until it's fixed |

status: owed

## .source

the wisher, 2026-12-29 (seed S142), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`. for mods, also the wish of
`.behavior/v2026_11_27.fix-mods-never-block-enrollment`.
