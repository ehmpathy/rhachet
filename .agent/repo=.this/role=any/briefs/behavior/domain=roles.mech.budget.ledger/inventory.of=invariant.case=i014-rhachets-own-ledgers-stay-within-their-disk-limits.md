# i014 — rhachet's own ledgers stay within their disk limits

## .statement

every ledger rhachet writes has a disk limit and never grows past it: the mech ledger of the box, each stream's event
ledger, and the strikes and markers. at the limit it drops its oldest done records to make room, and never these:

- a strike still inside its window
- a live quarantine's marker
- a kept event with no invocation yet

## .baseline

the mech ledger is at its limit, `'GiB 1'` (F124). the oldest day's records go, and the next ones are appended as ever.
`rhx roles mech ledger` says how far back it now reaches. its size is looked at as a day begins, and at each `'MiB 16'` more of
that day, so it may be past its limit by that much for a moment.

## .boundary cases

- a quarantined hook refused on every tool call for a week: old refusals drop, and the skill stays quarantined
- a flood that fills the limit inside one day: the oldest part of that day drops, never the one that is written to. strikes and markers are
  in files of their own, which no such drop touches, so the third strike still quarantines
- an event ledger full of events with no invocation yet: naught drops; the next set is refused (`[i018]`)
- a ledger of many worktrees: one per box, so one limit; a stream's event ledger is one per tree, so one limit
- a worktree that is gone: what it left in the runtime dir, its locks too, and among the kernel's nodes goes at the next init on the box, once naught of it is alive. one made again at that path just then loses naught (F317)

## .break paths

- an append that skips the size check · a drop that takes a strike the window still counts · a ledger added later with no
  limit · a limit per worktree, so thirty worktrees make thirty limits of one ledger

## .demo

owed: a refusal storm against a mech ledger at its limit (F84)
