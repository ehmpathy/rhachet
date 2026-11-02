# domain.term: this (a `.this` role)

term.chosen      = this         # said as "a `.this` role", written `repo=.this/role=<slug>`
term.kind        = adjective    # qualifies roles: "the `.this` roles"
term.boundary    = role         # which repo a role comes from
term.counterpart = package      # "a package role" — linked from `rhachet-roles-<pkg>`
term.synonyms.forbidden:
- native
- local
- repo-local
- own

## .what

a **`.this` role** is a role that lives in the repo itself, under `.agent/repo=.this/role=<slug>/`. a
**package role** is one linked from a role package, under `.agent/repo=<pkg>/role=<slug>/`. the word is the
directory's own: `repo=.this` is what a human sees on disk and in every ref.

## .refs

- src/domain.operations/init/roles/link/getAllLinkedRoleRefs.ts
- src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts
- src/domain.operations/init/roles/link/getNativeRoleSlugs.ts  (`native` — extant, left until disturbed)

## .reason

see `term=role.this._.choice.reason.md`
