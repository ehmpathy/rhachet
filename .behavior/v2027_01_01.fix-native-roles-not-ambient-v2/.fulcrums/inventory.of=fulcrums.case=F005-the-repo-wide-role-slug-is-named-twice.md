---
rework: clean
revoke: two-way
disputes: 5.1.execution.from_vision/i002/r001.blocker.1
confidence: 80%
---
# F005 — the repo-wide native role slug is named twice

## .the fork

the filter names the one ambient native role by the literal `'any'`
(`asRoleRefsOfActorExpanded.ts`). the sweep carrier names the same role by a constant,
`REPO_THIS_CARRIER_SLUG_FOR_MODS = 'any'` (`asRepoThisSweepCarrierRole.ts:26`), whose docblock calls it
"the repo-wide role's slug, the one `rhx init` findserts a budget for". two places now encode one
convention.

- (a) keep the literal in the filter; the constant is named for mods, so a reuse would misname
- (b) extract one constant for the repo-wide native role, and use it at both sites

## .taken

(a). the constant's name binds it to the mods carrier; to import it into the ambient filter would tie two
unrelated reasons to one name, and `domain.operations/actor` would import from `domain.operations/brains`.
(b) is a rename across two modules and a new name for a term the wish does not coin.

## .the dispute of peer review i002

- **reachable**: yes. the filter and the sweep carrier name one slug twice, so a rename of one would drift.
- **rational**: no. the wisher ruled (a) on #966, so a later rename is a choice already weighed.
- **relevant**: no. that call places the literal outside this change's defects.

- baseless: no. i read both sites and the two docblocks.
- reckless: no. the literal is one line, and a later shared constant is a clean edit.
- orphaned: no. none, the convention is named in the vision's awkward list and in this fulcrum.

## .rework

clean: (b) is one constant, two edits.

## .revoke

two-way.

## .confidence

80%. the convention is `any` in both places and #966 names it by the same literal; what is unsure is
whether the wisher wants the convention named once.

## .where

`src/domain.operations/actor/manifest/asRoleRefsOfActorExpanded.ts`,
`src/domain.operations/brains/asRepoThisSweepCarrierRole.ts:26`.

## .verdict

(a), ruled by the wisher on #966, 2027-01-01: keep the literal in the filter. peer review i001 asked for one shared constant; the wisher's call stands.
