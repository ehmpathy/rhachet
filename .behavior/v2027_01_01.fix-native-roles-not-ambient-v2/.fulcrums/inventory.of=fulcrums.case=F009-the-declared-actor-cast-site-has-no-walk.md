---
rework: clean
revoke: two-way
---
# F009 — the pin at the declared-actor cast site is walked and clamped

## .the fork

the pin (`asRoleSlugsOfRefsPinned`) is cast at three sites: the repo actor, the delta actor, and the
declared actor (`syncBootsForBrainDirs.ts` line 136). the repo actor path is walked by
`enroll.same-slug-roles` [case4], and the delta actor path by `getLinkedRolesWithHooks.integration.test.ts`
[case9]. the declared actor is walked by `blackbox/cli/init.native-roles.acceptance.test.ts` [case2].

the first draft of [case2] read the boot of the declared actor `crew`, and stayed green with the pin
reverted: the boot renders from refs the manifest already pins. the pin at line 136 feeds the repo
actor's own record, so [case2] now reads `actor.via.slug=crew/actor.json` and asserts its roles are the
pinned refs (`alpha/surfer`, `beta/surfer`), never the bare `surfer`.

- (a) keep the pin at line 136, with the record assertion as its clamp
- (b) remove the pin at line 136

## .taken

(a): measured. with the pin at line 136 reverted to bare slugs, rebuilt, [case2] goes red (18 passed, 1
failed). with the pin restored, 19 pass.

## .rework

clean.

## .revoke

two-way.

## .confidence

90%: the clamp bites on revert.

## .where

`src/domain.operations/init/boots/syncBootsForBrainDirs.ts:136`, `blackbox/cli/init.native-roles.acceptance.test.ts` [case2].

## .verdict

ruled (a), by measure.
