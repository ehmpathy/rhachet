# requirement: the ambient roles are the repo actor record, and among `.this` roles only `any` is ambient

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- a bare `rhx enroll claude` (an everyday `claude`) boots `repo=.this/role=any` and every recorded
  package role, and no other `.this` role
- every linked `.this` role stays enrollable by name: `rhx enroll claude --roles +persona.carol` mints a
  delta actor that boots the ambient set plus the lens
- the repo actor's `actor.json` (`.agent/.actors/actor.via.repo=ambient/actor.json`) is git-tracked, and
  it names the same set its `boot.md` renders
- only `rhx init` writes that record. `rhx init +x` and `rhx init -x` edit it; `rhx init -any` is refused
- the hook sync follows the ambient set: the `.this` budget hook is credited to `any`, so a bare enroll
  is never refused for a hook of a role it lacks (requirement case 9)
- a record from a prior release is re-seeded once, and the report names each `.this` role that no
  longer boots by default, beside the `rhx init +<slug>` that restores it
- an init from any dir of the repo converges the same record: the facts it reads are the gitroot's

## .clamp

- `src/domain.operations/actor/repo/asRepoActorRecordNext.ts` — the record after an init: minted from
  the seed, re-seeded once from a legacy record, or kept less each slug that vanished; then the `±x`
  deltas apply, `any` always held while its dir exists, `-any` refused
- `src/domain.operations/actor/repo/asRepoActorRecordSeed.ts` — the seed: `any` plus every linked
  package role
- `src/domain.operations/actor/repo/setRepoActorRecordConverged.ts` — writes the record
- `src/domain.operations/actor/repo/getAllAmbientRoleRefs.ts` — the linked refs the record names, the
  set enroll, the boot render, and the hook sync read
- `src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts` — the budget hook rides `any` when
  budgeted, else the first budgeted ambient role
- `src/domain.operations/actor/repo/asRepoActorRecordReportLines.ts` — the upgrade report names each
  dropped lens and the command that restores it

## .proof

| tier | test | status |
|---|---|---|
| unit | `src/domain.operations/actor/repo/asRepoActorRecordNext.test.ts` — mint, re-seed, keep, `±x`, an absolute list (package slugs set, `.this` slugs kept and added), `-any` refused, `any` always held | ✅ green 2026-10-25 |
| unit | `src/domain.operations/init/roles/link/getAllRepoThisRoleSlugs.test.ts` [case1][t1] — a subdir cwd still lists the gitroot's `.this` slugs | ✅ green 2026-10-25 |
| unit | `src/domain.operations/actor/repo/asRepoActorRecordSeed.test.ts` · `isRepoActorRecordLegacy.test.ts` · `asRepoActorRecordReportLines.test.ts` | ✅ green 2026-10-25 |
| integration | `src/domain.operations/actor/repo/setRepoActorRecordConverged.integration.test.ts` | ✅ green 2026-10-25 |
| integration | `src/domain.operations/brains/getAllRepoThisRolesWithHooks.integration.test.ts` — the carrier is `any`, never a lens that sorts first | ✅ green 2026-10-25 |
| acceptance | `blackbox/cli/enroll.ambient-is-the-record.acceptance.test.ts` [case1] — a bare enroll boots `any` and mechanic, never the lens; [case2] — `+persona.carol` mints a delta actor with the lens; [case3] — the budget hook is credited to `any`, not `alpha`, and the bare enroll is not refused. with the carrier reverted to name order, [case3] goes red | ✅ green 2026-10-25 |
| acceptance | `blackbox/cli/init.repo-actor-record.acceptance.test.ts` [case1] — a mint, the record tracked, and `rhx actor list` shows the recorded set; [case2] — `+x` / `-x`; [case3] — a legacy record re-seeded once, each lens named; [case4] — a vanished slug dropped and named; [case5] — an init from a subdir keeps the record whole (red with the facts read at the cwd) | ✅ green 2026-10-25 |

## .source

the wisher, 2026-10-18, `ehmpathy/rhachet#619` and `v2026_10_18.fix-native-roles-not-ambient`: among
`.this` roles only `role=any` is ambient; every package role stays ambient; every linked `.this` role
stays enrollable by name; the repo actor record is the tracked definition of the ambient set.
