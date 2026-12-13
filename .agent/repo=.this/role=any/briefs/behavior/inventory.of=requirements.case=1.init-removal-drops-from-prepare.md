# requirement: `rhx init --roles -xyz` drops `xyz` from `prepare:rhachet` 🔴

part of the [requirements inventory](./inventory.of=requirements._.md). **critical.**

## .the requirement

after `rhx init --roles -xyz` (or its bare-sigil alias `rhx init -xyz`), the `prepare:rhachet` entry
in `package.json` no longer names `xyz`. every other role and flag in that entry survives untouched.

it holds in every form `rhx init` reads its `--roles` in — space (`--roles a xyz`), comma
(`--roles a,xyz`) and inline (`--roles=a,xyz`) — and the entry keeps the form it was written in.

so the next `npm install` / `pnpm install`, which runs `prepare` → `prepare:rhachet`, never re-links a
role the human removed.

## .scope — under `.agent/actors.yml` (ruled 2026-11-14)

where a repo declares `.agent/actors.yml`, `prepare:rhachet` carries no `--roles` list: the manifest
owns the roles, and the next install re-links what the manifest declares. so `rhx init --roles -xyz`
there is refused (exit 2), with a hint that names the `actors.yml` edit that drops `xyz` — never a
silent no-op, and never a second source of truth beside the manifest. the intent holds: a role the
human removes (from `actors.yml`) is never re-linked by the next install.

- ruled by the director, 2026-11-14, on fulcrum F13 of `v2026_10_07.feat-actors-yml`: keep the
  guess; listed in #699 for the commander's review. a repo with no manifest keeps the requirement
  unchanged
- proof: `blackbox/cli/init.actors-yml.acceptance.test.ts` — `--roles` beside a manifest is refused,
  with the `actors.yml` hint

## .amended — 2026-10-19, by the wisher

`prepare:rhachet` becomes a bare `rhx init`, with no role list: the repo actor's tracked record
(`.agent/.actors/actor.via.repo=ambient/actor.json`) holds the roles, and init links and boots from it
(`v2026_10_18.fix-native-roles-not-ambient` seed S7). the requirement's intent holds unchanged — **a
removal is never undone by the next install** — and its mechanism moves: `rhx init -xyz` drops `xyz` from
the record, and the bare `rhx init` an install runs never re-links it. the proof moves with it; the
`prepare:rhachet` delta tests above retire once the role list is gone. this amendment covers a repo
with no `.agent/actors.yml`; under one, the scope above holds as ruled.

## .why

`prepare:rhachet` is how a repo re-links its roles on every install, for every teammate and every
fresh clone. a removal that leaves it alone undoes itself at the next install — silently: the human
sees `xyz` gone, a teammate's install brings it back.

## .clamp

- `src/domain.operations/actor/repo/asRepoActorRecordNext.ts` — `-xyz` drops `xyz` from the record's
  roles, in every record state; an absolute `--roles` list sets the package slugs
- `src/domain.operations/actor/repo/setRepoActorRecordConverged.ts` — writes the record, the one set
  every bare `rhx init` links and boots from
- `src/domain.operations/init/prep/setPrepareRhachetBare.ts` — rewrites a `prepare:rhachet` that
  carries a role list to a bare `rhachet init` (via `asPrepareRhachetBare`), so no install replays a
  removed role
- `src/contract/cli/invokeInit.ts` — every `rhx init` converges the record before it links

## .history — how the clamp was lost

`v2026_07_07.fix-rhx-init` (#418) shipped incremental `--roles +role/-role` and the bare-sigil alias.
its vision listed open question 6, *"should incremental interact with `--keys` / `--hooks` / `--prep`?"*,
and marked it answered from code: *"they compose with whatever set the incremental step produces"*.
the execution then recorded *"`--keys`/`--prep` narrows to `adds` in incremental mode"* as
*"⚠️ by design"*. the requirement was never written as one, so no test held it.

## .proof

| tier | test | status |
|---|---|---|
| unit | `src/domain.operations/actor/repo/asRepoActorRecordNext.test.ts` — `-lens drops a .this role`, and an absolute list sets the package slugs | ✅ green 2026-10-25 |
| unit | `src/domain.operations/init/prep/asPrepareRhachetBare.test.ts` — a role list in `prepare:rhachet` becomes a bare `rhachet init` | ✅ green 2026-12-13 |
| integration | `src/domain.operations/init/prep/setPrepareRhachetBare.integration.test.ts` [case4] — an init from a subdir rewrites the gitroot's `prepare:rhachet` | ✅ green 2026-12-13 |
| acceptance | `blackbox/cli/init.incremental.acceptance.test.ts` [case3.1] — `init --roles -architect` drops architect from the record | ✅ green 2026-10-25 |
| acceptance | `blackbox/cli/rhx.acceptance.test.ts` [case5] [t2.1] — the bare `rhx init -ergonomist`: the record drops ergonomist, and the install replay is a bare `rhachet init` | ✅ green 2026-10-25 |
| acceptance | `blackbox/cli/init.repo-actor-record.acceptance.test.ts` [case2] [t1] — `rhx init -persona.carol` drops a `.this` role; [case3] — a legacy `prepare:rhachet` becomes a bare `rhachet init` | ✅ green 2026-10-25 |

all are green against a fresh `npm run build`, so the entry is `proven`.

## .source

the wisher, 2026-10-02 (`v2026_09_26.fix-config-blend` seed 27): *"we MUST ensure that `rhx init -xyz`
removes the role xyz from the `prepare:rhachet` list … thats a critical requirement"*.
