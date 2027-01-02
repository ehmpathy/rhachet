# domain.term: strike

term.chosen   = strike
term.kind     = noun          # and the verb: to strike a skill
term.boundary = mech.budget
term.status   = DECLARED
term.synonyms.forbidden:
- violation
- penalty
- fault
- trip

## .what

**one count against a skill on a trigg, for one act past its own budget.** it names the key and the measured value;
the third in one window quarantines that skill on that trigg, in that worktree. the window is one hour, or three ticks of
the cron where that is longer; no key sets it.

half of a pair: `spread` · `strike`, the two answers to an invocation that passes a budget key
(`term=mech.budget.spread`). a strike always comes with the act that stopped the invocation: a cancel, or a refused
start.

- each `size`, each `time.*` total, each `proc.*` count strikes; each `rate` spreads
- an orphan strikes too: a leftover is an act of its own, past no key
- an invocation ended by a shared limit (`budget.sum`) is cancelled, unstruck: the skill was not at fault
- a flood of events past the event rate is refused and recorded, and strikes no one
- an invocation no budget reaches is never struck

which acts strike has one home, the invariant of a breach of an invocation's own budget; this entry names the word.

## .refs

- `term=mech.budget.spread._.choice._.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget.strike/inventory.of=invariant.case=i008-a-breach-of-its-own-budget-is-one-strike.md`

## .reason

- `term=mech.budget.strike._.choice.reason.md`
