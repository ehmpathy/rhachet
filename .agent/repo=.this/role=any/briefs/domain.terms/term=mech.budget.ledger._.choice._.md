# domain.term: ledger

term.chosen   = ledger
term.kind     = noun
term.boundary = mech.budget
term.status   = DECLARED
term.synonyms.forbidden:
- journal
- meter
- log
- entry (for one line of it: say `record`)
- run ledger, invocation ledger, cost ledger (say `mech ledger` where it stands beside a sock's)

## .what

**the box's record of what each invocation cost.** one record per invocation, a refused one too, on any trigg, budgeted or not: what was invoked,
by whom, in which worktree, how it ended, and its figures. `rhx roles mech cost`, `statistics`, and `ledger` read it.

most of its records are of an **invocation** (`term=mech.invocation`). what is none has a kind of its own, so no field is null because it is some other kind's:

| kind | a fact of |
|---|---|
| `keeper-stop` | what a keeper kept up, ended by no invocation of its own |
| `quarantine` | an order, set or lifted |
| `ticks-missed` | ticks of a cron that invoked no skill |
| `event-refused` | an event a sock turned away, or gave up, with no skill invoked |
| `upkeep` | the watch's own work (`term=mech.budget.ledger.overhead`) |

one per box, at `~/.rhachet/ledger/`. in prose beside a sock's, say **mech ledger**; the sock's is the **event ledger**.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget/define.strike-and-quarantine.md` (`.the mech ledger`)

## .reason

- `term=mech.budget.ledger._.choice.reason.md`
