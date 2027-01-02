# domain.term: wake

term.chosen   = wake
term.kind     = noun          # and the verb: the os wakes an invocation
term.boundary = mech.trigg
term.status   = DECLARED
term.synonyms.forbidden:
- poll
- fire
- launch
- activation

## .what

**one short process the os starts when a cron's timer or a sock's socket has work.** it finds which triggs are on that address, starts an invocation
for each, and ends. between two wakes, no process of rhachet is alive.

- one wake may start many invocations, one per trigg; and it may start none, where no tick is due or no event is owed
- within one wake, an event is tried once
- a clone is **woken** too (`rhx clone wake`), from its transcript. that is `clone.wake`, another boundary

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs/philosophy.rhachet-waits-so-role-code-does-not.md`

## .reason

- `term=mech.trigg.wake._.choice.reason.md`
