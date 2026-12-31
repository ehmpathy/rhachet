# i021 — rhachet's own ledgers stay within their disk caps

## .statement

every ledger rhachet writes has a declared `iron.disk.size` and never grows past it. the clamp
rhachet gives a role's mech, it obeys itself. the ledgers:

- the run ledger (`[i015]`)
- each sock copy's event ledger, and its event quarantine (`[i018]`, `[i019]`)
- the quarantine's markers and strikes (`[i003]`, `[i004]`)

one difference, at the cap. a role's mech past its cap is cancelled and struck. a rhachet ledger has
no run to cancel, so it drops its oldest done records to make room, and never these:

- a strike still inside the strike window
- a live quarantine's marker
- a kept event with no run yet (`[i018]`)

## .baseline

the run ledger is at its cap, `'MiB 256'`. the next run drops the oldest day's records, then appends
its own. `rhx roles mech ledger` says how far back the ledger now reaches.

## .boundary cases

- a quarantined `PreToolUse` hook refused on every tool call for a week: the run ledger stays at its
  cap; old refusals drop, and the mech stays quarantined
- a flood that fills the cap inside one strike window: refusals drop first; each strike in the
  window stays, so the third still quarantines
- a run ledger of many worktrees: one ledger per repo clone, so one cap, never one per worktree
- an event ledger full of events with no run yet: naught drops; the next set is refused (`[i018]`)
- a cap lowered below what the ledger already takes: the next append drops down to the new cap
- two appends at the cap at one instant: both land, and the ledger is still within its cap

## .break paths

- an append that skips the size check · a drop that takes a strike the window still counts · a ledger
  added later with no cap declared · a cap read per worktree, so thirty worktrees make thirty caps ·
  a full disk caused by the very ledger that records disk breaches

## .demo

owed: a refusal storm against a capped run ledger (F84)
