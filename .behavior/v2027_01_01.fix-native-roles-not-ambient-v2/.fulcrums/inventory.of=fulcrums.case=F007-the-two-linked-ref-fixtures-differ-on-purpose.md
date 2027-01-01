---
rework: clean
revoke: two-way
disputes: 5.1.execution.from_vision/i001/r001.nitpick.2
confidence: 85%
verdict: null
---
# F007 — the two `REFS_LINKED` fixtures differ on purpose

## .the fork

`asRoleSlugsOfRefsPinned.test.ts` and `asRoleRefsOfActorExpanded.test.ts` each declare a module-level
`REFS_LINKED`. a peer lane asks for one shared fixture under `src/.test/assets/`.

- (a) dispute: the two lists contain different refs because the two operations read different shapes.
- (b) concede: extract one shared list.

## .taken

(a).

- **reachable**: yes, the two names match.
- **rational**: no. the lists share no refs beyond the name: one is package roles alone, the other is a
  `.this` role beside a package role of one slug, which is the shape the pin tests need.
- **relevant**: no. the rule asks for a shared fixture where the same shape appears in 2+ files; the shapes differ.

a shared list would need a union of both, and each case would narrow it again, so a reader would learn less
at each case.

## .orphaned

- baseless: no. i read both test files and compared the two lists ref by ref.
- reckless: no. a wrong call costs one asset file later, and undoes at once.
- orphaned: no. none, each test file states its own refs and the dispute leaves no work behind.

## .rework

clean: (b) is one asset file and two imports.

## .revoke

two-way.

## .confidence

85%.

## .where

`src/domain.operations/init/boots/asRoleSlugsOfRefsPinned.test.ts`,
`src/domain.operations/actor/manifest/asRoleRefsOfActorExpanded.test.ts`.

## .verdict

null
