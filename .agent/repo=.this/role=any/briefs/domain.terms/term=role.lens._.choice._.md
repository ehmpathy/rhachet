# domain.term: lens

term.chosen   = lens
term.kind     = noun          # "a lens", "the lenses"
term.boundary = role          # a lens is one kind of role: a `.this` role other than `any`
term.synonyms.forbidden:
- native role (the prior name for every `.this` role, `any` included; it named the dir, not the use)
- persona (one common kind of lens, not the class)

## .what

a **lens** is a `.this` role other than `any`: a role a repo keeps under `.agent/repo=.this/role=<slug>`
to look at its work one way (a persona, a reviewer focus). a lens is enrollable by name, and it is
**not ambient** until `rhx init +<slug>` records it in the repo actor record.

`any` is never a lens: it is the one `.this` role that is always ambient. a package role is never a lens:
every linked package role stays ambient.

## .refs

- src/domain.operations/actor/repo/asRepoActorRecordNext.ts   (`cause: 'lens'` — a re-seed drops each lens)
- src/domain.operations/actor/repo/asRepoActorRecordSeed.ts   (the seed holds no lens)
- src/domain.operations/actor/repo/asRepoActorRecordReportLines.ts  (each dropped lens beside `rhx init +<slug>`)
- src/domain.operations/actor/repo/asAmbientRoleRefs.ts

## .reason

see `term=role.lens._.choice.reason.md`
