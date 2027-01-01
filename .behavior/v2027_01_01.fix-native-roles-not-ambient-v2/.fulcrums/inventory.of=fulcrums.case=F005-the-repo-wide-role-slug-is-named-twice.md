---
rework: clean
revoke: two-way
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

taken (b-lite) on peer review i001: the filter imports `REPO_THIS_CARRIER_SLUG_FOR_MODS`, so `any` is named once. no rename and no new term: the constant's docblock already calls it the repo-wide role's slug. three reviewers raised the drift; the import is one line. the wisher may still rule for a renamed constant.
