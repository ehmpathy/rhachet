# domain.term: cron

term.chosen   = cron
term.kind     = noun
term.boundary = mech.trigg
term.status   = DECLARED
term.synonyms.forbidden:
- scheduler (names the os tools an invocation may not call: crontab, systemd timers, systemd-run, at)
- timer (the os object that wakes a cron; never the mech)
- job
- poller

## .what

**a schedule: a trigg that invokes a skill at each tick.** the role's build declares a cron by
its `source`, `rhx get cron://PT1H --output echo`, and its `invoke`; the role's generated `mech.yml` lists it.
`rhx init` writes an os timer for it (systemd `--user`; ubuntu only); each tick wakes one short
`rhx` process for the skill, under its budget. a late tick is skipped, never stacked. the skill decides
what the tick means. no process of the cron, or of rhachet, lives between ticks.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs/howto.debounce-a-skill.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/` (the vision)

## .reason

- `term=mech.trigg.cron._.choice.reason.md`
