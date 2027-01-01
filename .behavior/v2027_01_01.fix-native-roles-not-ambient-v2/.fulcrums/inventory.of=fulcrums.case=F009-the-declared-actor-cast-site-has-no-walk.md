---
rework: clean
revoke: two-way
---
# F009 — the declared-actor cast site has no test that walks it

## .the fork

the pin (`asRoleSlugsOfRefsPinned`) is cast at three sites: the repo actor, the delta actor, and the
declared actor (`syncBootsForBrainDirs.ts` line 136). the pin is one pure transformer with its own unit
test. the repo actor path is walked by `enroll.same-slug-roles` [case4], and the delta actor path is
read by `getLinkedRolesWithHooks.integration.test.ts` [case9]. the declared actor alone has no walk.

- (a) ci proves what is written; the declared-actor walk is a later pull
- (b) write an integration case in `setDeclaredActorsOndisk.integration.test.ts` now

## .taken

(a), for now: the integration tier cannot run on the box of this session (two keys are absent), so a
case written now would be unproven until ci runs it, and a fixture of an actors.yml over two roles of one
slug is a guess I cannot check. the wisher rules whether it is owed here.

## .rework

clean: one integration case, no prod change.

## .revoke

two-way.

## .confidence

65%: the pin is shared code, so the declared site is likely right, but I have not seen it walked.
the doubt is low on the code and high on the test, which is why it is named.

## .where

`src/domain.operations/init/boots/syncBootsForBrainDirs.ts:136`, `src/domain.operations/init/boots/setDeclaredActorsOndisk.integration.test.ts`.

## .verdict

open.
