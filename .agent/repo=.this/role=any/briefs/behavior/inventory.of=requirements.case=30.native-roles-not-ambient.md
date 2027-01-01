# requirement: with no manifest, of the native roles only `.this/any` is ambient

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

with no `.agent/actors.yml`, the ambient roles are every package role and, of the repo's native roles,
`.this/any` alone. every other native role stays linked and enrollable by name
(`rhx enroll claude --roles <native>`, `--roles +<native>`). under a manifest, its `ambient:` actor is the
whole statement of the ambient roles, as before.

- one transformer says it for the init render and a bare enroll: `asRoleRefsOfActorExpanded`
- the ambient set reaches a bare enroll and a delta re-derive as slugs; a slug a linked ref outside the set
  also ships is pinned as `repo/role`, so a native role that shares the slug of a package role never returns through the bare slug (`asRoleSlugsOfRefsPinned`)
- why: each ambient role costs tokens in every session. a repo should add a native role for one task at no
  cost to every other task (ehmpathy/rhachet#966)

## .clamp — landed

- `src/domain.operations/actor/manifest/asRoleRefsOfActorExpanded.ts` — the no-manifest filter
- `src/domain.operations/init/boots/asRoleSlugsOfRefsPinned.ts` — the pin
- `src/domain.operations/roles/focus/ambient/asRoleSlugsAmbientAtFocus.ts` — a pinned token reads the
  focus recorded under its role slug

## .proof

| tier | test | status |
|---|---|---|
| unit | `asRoleRefsOfActorExpanded.test.ts` [case1] [t1] — of the native roles, `any` alone; [t2] — no `any` linked, no native role; [case1b] — a manifest makes a native role ambient; [case1c] — a manifest that lists `.this/any` beside package roles gives those roles alone, the third test of #966 | ✅ green |
| unit | `asRoleSlugsOfRefsPinned.test.ts` [case2] — a shared slug is pinned; [case1] and [case3] — the rest stay bare | ✅ green |
| integration | `blackbox/cli/enroll.same-slug-roles.integration.test.ts` [case4] — `rhx init` and a bare enroll boot `.this/any` and not an unnamed native role; `--roles +side` boots it | ✅ green in ci, the run of the tier (the shard of `enroll.same-slug-roles`); the tier needs two keys that this box lacks, so ci alone runs it |
| acceptance | `blackbox/cli/init.native-roles.acceptance.test.ts` [case1] — `rhx init`, a bare enroll, and `--roles +side` in a repo with a native role beside `any`: `any` boots alone, `+side` boots the native role, a typo is refused; stdout and boot snapped. [case2] walks a declared repo actor over a shared slug, and clamps the pin at its cast site: the repo actor's record names pinned refs, and the case is red with the pin reverted [case3] walks a repo with no `.this/any`. [case4] clamps the pin at the delta re-derive: a delta actor over a shared slug, its record exactly the package role, bare `surfer` with the pin reverted. [case5] clamps the pin at the bare enroll: red with it reverted. [case6] walks a manifest that names `.this/any` and `.this/side`: both boot, the wish's third test | ✅ green, 46 tests. [case7] and [case8] walk a budgeted `.this/alpha` that carries the stop sweep and is left out of the ambient set, with hooks in claude's real shape: `init --hooks`, a bare enroll, a second `init --hooks`, and a second bare enroll all exit 0, with and without `.this/any`. [case9] is the control: a hook of an unenrolled `.this/side` refuses a bare enroll and names `side` alone |

## .source

ehmpathy/rhachet#966, and the wisher's approval of the vision for it.
