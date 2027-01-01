---
rework: clean
revoke: two-way
---
# F002 — the stop sweep carrier may be a lens no delta actor names

## .the fork

the framework-owned stop sweep (`roles cost --all`) attaches to the first budgeted `.this` role in slug
order (`getAllRepoThisRolesWithHooks.ts:110`). a budgeted lens that sorts before `any` (say `.this/alpha`)
carries it. with no manifest the root hook pass writes the hooks of every linked role into the repo actor,
so the repo actor keeps the sweep. a delta actor derives its hooks from its own roles; it keeps the sweep
only where a clone or a mod arms it (`getLinkedRolesWithHooks.ts:191`).

- (a) leave the carrier rule as is; a delta actor with no clone is one no human is in
- (b) move the carrier to `any` where `any` is budgeted

## .taken

(a): narrow scope. a delta actor exists only once enrolled, and an enroll writes a clone dir, which arms
the sweep for every seat.

## .rework

clean: a carrier-order change in one transformer.

## .revoke

two-way.

## .confidence

90%: a seat runs a stop only while a clone runs in it, and `isCloned` is true for any clone dir in the
repo (`getOneStopSweepRelevance.ts:28`), so the sweep rides every seat (`getLinkedRolesWithHooks.ts:194`).
read, not run: execution adds a test with a budgeted `.this/alpha` and a `-driver` delta actor.

## .where

`src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts`, `src/domain.operations/brains/getLinkedRolesWithHooks.ts:184-196`.

## .verdict

(a), ruled by the wisher on #966, 2027-01-01. the carrier rule stays.

## .walked

the case the wisher named, run through the built cli (acceptance `init.native-roles` [case7] and [case8]): no manifest, a budgeted `.this/alpha`, no mod, with an unbudgeted `.this/any` and with none.

- the first walk passed for a false cause. the fixture's test adapter wrote flat hook entries (`{ matcher, command, timeout }`), and the spawn check reads `entry.hooks`, then `hook.author`, so it met no hook at all. the fixture now ships an adapter that writes claude's real nested shape, with an author on each hook.
- in that shape a bare enroll was refused. the repo actor keeps the union of every linked role's hooks, the sweep is authored by `.this/alpha`, and alpha is not ambient. the refusal was real, and every bare enroll of such a repo met it.
- cure at the cause: the sweep is the repo's, whoever carries it and whatever arms it. `isHookOfRepoSweep` (an author under `repo=.this`, and the sweep command) replaces the exemption for mods alone. the settings narrow, the manifest narrow, and the spawn check all read it, so one rule serves each actor. [case7] and [case8] are green with the real shape.
- control: [case9] puts a hook of a `.this/side` role, not enrolled, into the repo actor settings. a bare enroll refuses it and names `side`, never `alpha`. each unit suite of the three functions has the same pair: a sweep of `alpha` is kept, and a `.this` hook that is no sweep is reported.
- wider result, not cured here: with no manifest the repo actor keeps the whole union of linked roles' hooks, so a non-sweep hook of a native role the ambient set leaves out also refuses a bare enroll. [case9] shows it. that is a seam of its own (narrow the repo actor's hooks to its ambient roles, and keep the authorless ones a human added). ruled, cure naught of it here: on main a `.this` role declares no hooks, so the sweep is the one hook it can author, and no repo meets the case today. #897 gives such a role hooks by its `mech.yml`, so that pull takes the seam, and its owner is told.
