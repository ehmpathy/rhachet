# domain.term: keeper

term.chosen   = keeper
term.kind     = noun
term.boundary = mech
term.pair     = `term=mech.skill`
term.status   = DECLARED
term.synonyms.forbidden:
- keep (as a noun for the skill, or as the key; it stays the verb)
- daemon
- outlive (as the verb for what it does)
- service

## .what

**a skill with `keeper`: it leaves a process alive on purpose.** the skill is invoked as any skill is, runs, and exits. what
it leaves alive is its **kept process**. the key is `keeper`, with one key in it, `reason`, required.

a keeper is a skill, never a trigg. it has one budget: `time.*` totals the invocation alone, and `iron.*` and `proc.depth` limit
the invocation and the kept process together. rhachet makes one box (a systemd slice) per keeper, per worktree, and each process
the invocation leaves lives inside it. its address is a skill's: `skill://repo=<repo>/role=<role>/skill=<skill>`.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills.keepers/define.keeper.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`

## .reason

- `term=mech.skill.keeper._.choice.reason.md`
