# domain.term: manifest

term.chosen   = manifest
term.kind     = noun
term.boundary = mech
term.status   = DECLARED
term.synonyms.forbidden:
- declared (as a suffix: `RoleSkillDeclared`)
- spec
- config

## .what

**what an author wrote of the mechs: a role's `mech.yml`, the `mech` of its build, a mod, or the repo's `.agent/budget.mech.yml`.** it is sparse:
a key left out is a key no one wrote. it may have faults (`term=mech.fault`).

- told apart from what exists: `RoleSkill` and `RoleTrigg` are what a role has, with each key there, null where no one wrote it. one step leads from
  the manifest to them
- a role's is a `RoleMechManifest`; a repo's is a `RepoMechManifest`, which names triggs and no skill

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget/define.mech-yml-layers.md`

## .reason

- `term=mech.manifest._.choice.reason.md`
