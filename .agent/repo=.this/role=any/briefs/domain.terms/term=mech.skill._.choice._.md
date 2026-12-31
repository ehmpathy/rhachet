# domain.term: skill

term.chosen   = skill
term.kind     = noun
term.boundary = mech
term.pair     = `term=mech.trigg`
term.status   = DECLARED
term.synonyms.forbidden:
- job
- task (a live process or thread: `term=mech.budget.proc.task`)
- command
- action

## .what

**the work: one executable a role ships, run as `rhx <skill>`.** a mech is a skill or a trigg, never
both: the skill is what runs, and a trigg is an entry that runs it. a human or a clone may also run a
skill with no trigg at all. a skill belongs to a role, and its address is `skill://repo=<repo>/role=<role>/skill=<skill>`;
what fires a trigg belongs to none.

in `mech.yml` a skill has only a `budget`, and `keeper` where it is one (`term=mech.skill.keeper`), under `skills:`;
its file already lists it. its object is `RoleSkill`, the peer of `RoleTrigg`; what an author wrote of it is in a manifest (`term=mech.manifest`).

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills/catalog.of=mech.kind=skill.md`

## .reason

- `term=mech.skill._.choice.reason.md`
