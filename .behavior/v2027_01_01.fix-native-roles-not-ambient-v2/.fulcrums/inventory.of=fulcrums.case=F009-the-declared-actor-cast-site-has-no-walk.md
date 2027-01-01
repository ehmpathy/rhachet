---
rework: clean
revoke: two-way
---
# F009 — the pin at the declared-actor cast site is walked, and not clamped

## .the fork

the pin (`asRoleSlugsOfRefsPinned`) is cast at three sites: the repo actor, the delta actor, and the
declared actor (`syncBootsForBrainDirs.ts` line 136). the pin is one pure transformer with its own unit
test. the repo actor path is walked by `enroll.same-slug-roles` [case4], and the delta actor path by
`getLinkedRolesWithHooks.integration.test.ts` [case9].

the declared actor is now walked too: `blackbox/cli/init.native-roles.acceptance.test.ts` [case2], a
declared repo actor `crew` over a base, with a native `surfer` beside the package `alpha/surfer` and
`beta/surfer`. the case passes, and its boot snap shows both package roles and not the native one.

but the clamp does not bite. I reverted the pin at line 136 to bare slugs, rebuilt, and ran the case:
it stayed green. so the case proves the flow and not the pin at that site.

- (a) keep the pin at line 136 and the walk; the pin is cheap and the three sites stay one shape
- (b) remove the pin at line 136, since no scenario I built needs it

## .taken

(a): the wish and the vision do not ask for a change of that site, and a removal is a design change I
should not make on one measurement. the walk stays as proof of the flow, and it says plain in its own
comment that it does not clamp the pin.

## .rework

clean: one line at the site, or none.

## .revoke

two-way.

## .confidence

60%: I could not build a scenario where the pin at line 136 matters. either the repo actor is rendered by
exact refs before this pass, so the pass adds no re-admit, or the scenario that needs it is one I did not
find. the wisher may know which.

## .where

`src/domain.operations/init/boots/syncBootsForBrainDirs.ts:136`, `blackbox/cli/init.native-roles.acceptance.test.ts` [case2].

## .verdict

open.
