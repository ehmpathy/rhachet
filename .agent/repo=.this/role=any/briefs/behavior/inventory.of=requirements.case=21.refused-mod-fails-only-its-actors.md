# requirement: a refused mod is skipped, and fails no actor

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- a refused mod is skipped whole: its role boots as published, and every sound mod still applies
- `rhx init`, `rhx enroll`, and the boot each exit 0, and name the skipped mod with its fix
- the stop names it until it's fixed, per requirement 39, in the [inventory](./inventory.of=requirements._.md)

.amended 2026-12-29 by the wisher (seed S142): no mod blocks an init, an enroll, or a boot. #846 (v1.55.1) shipped
it. until then, all three exited 2 for each actor that carried the role.

## .clamp

- `src/domain.operations/mods/syncRoleModdedViews.ts` — a refusal is returned per role, never thrown
- `src/domain.operations/mods/getOneRoleModVerdict.ts`, on main — a boot reads `skipped`, never a throw

## .proof

| tier | test | status |
|---|---|---|
| integration | `src/domain.operations/mods/syncRoleModdedViews.integration.test.ts` `[case5]`, `[case11]` | ✅ green |
| acceptance | `blackbox/cli/roles.mods.acceptance.test.ts` `[case5]` | ✅ green |
| acceptance | `blackbox/cli/init.mods.acceptance.test.ts` `[case2]` | ✅ green 2026-11-07 |
| integration | `blackbox/cli/enroll.mods.integration.test.ts` `[case2]` `[t1]` (an enroll without the role) | ✅ green 2026-11-07 |

status: proven

## .source

F13 of `.behavior/v2026_10_16.feat-role-edit-overlay` (usecase 12).
