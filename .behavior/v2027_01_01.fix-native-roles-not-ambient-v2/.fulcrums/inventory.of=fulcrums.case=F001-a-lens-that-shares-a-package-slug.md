---
rework: clean
revoke: two-way
---
# F001 — a `.this` lens that shares a package slug follows its ref, not its slug

## .the fork

a repo may carry a `.this` lens beside a package role of the same slug; both are linked refs
(`inventory.of=requirements.case=13`). this repo does: `.this/architect` beside `ehmpathy/architect`.

the filter keys on refs, so the repo actor render drops `.this/architect` and keeps `ehmpathy/architect`.
but the ambient set is cast to bare slugs before a delta actor re-derives (`asRoleSlugsOfRefs`,
`syncBootsForBrainDirs.ts:120`; `invokeEnroll.ts:360`), and a bare slug expands into every linked ref of
that slug (`asRoleRefsForEnrolledSlugs.ts:38-42`, F11). so `architect` re-admits `.this/architect` in every
`-driver` actor, and in a bare enroll too: `invokeEnroll.ts:552` expands `enrollment.roles` (slugs) over
`refsLinked`. render and enroll disagree, and the lens leaks back into the very session #966's first test
checks.

- (a) the lens stays out everywhere: where an ambient slug is shared with a linked `.this` lens, the cast
  pins it as `repo/role` (`ehmpathy/architect`), which the slug expansion already honors (F11: a
  `repo/role` slug pins one ref)
- (b) a `.this` role that shares a package slug is ambient, as a shadow

## .taken

(a). the wish names the rule by origin: of the native roles, `any` alone. a shadow of a package role is
what `repo=.mods` exists for (`howto.mod-a-role`). the cure reuses the extant `repo/role` pin; it adds no
roster.

## .rework

clean: one cast at the two `asRoleSlugsOfRefs` sites that feed the ambient set, and one test with
`.this/architect` + `ehmpathy/architect` and a `-driver` actor.

## .revoke

two-way: a later release can let a shadow back in with no data lost.

## .confidence

85% on the defect (each step read: the cast, the expansion, the re-derive input). 70% on the cure: whether
every reader of a delta actor's slugs accepts a `repo/role` token is [research] at execution.

## .where

`src/domain.operations/init/boots/asRoleSlugsOfRefs.ts`, `syncBootsForBrainDirs.ts:117-135`,
`src/contract/cli/invokeEnroll.ts:357-367`, `src/domain.operations/init/boots/asRoleRefsForEnrolledSlugs.ts`.

## .verdict

(a), ruled by the wisher on #966, 2027-01-01. the cast pins a shared slug as `repo/role`.
