# i015 — one run ledger record per run and per refusal

## .statement

every run and every refusal, of every kind of trigg and every direct call, appends exactly one record to
the run ledger. each record names its cost, its event (`ran` · `refused` · `quarantined` ·
`skipped`), its `skill`, its `trigg` (as `"trigg": "call"` for a direct call), and its `invoke` (the call the entry
runs, which tells two entries of one stream apart), and who ran it: `clone` (null where a human called, or no clone was
near), actor, and tree. every worktree of one repo clone appends to one run ledger. each name is used for one case:
`refused` where a gate turns a run away, `skipped` for a cron tick while the last run lives, `quarantined` for the
write of a quarantine marker alone, `ran` for every run that started.

the run ledger is distinct from a sock copy's event ledger (`[i018]`, `[i019]`).

## .baseline

one `rhx git.crew.poll` from `@:driver` appends one record: `skill://repo=ehmpathy/role=mechanic/skill=git.crew.poll ·
call · @:driver · cpu 312 ms · wall 1.4 s · births 6 · event ran`.

## .boundary cases

- a run cancelled at its breach: one record, with the strike on it
- a start refused (quarantined, `proc.width` full, `budget.sum` full): one record, `event refused`, and
  why
- a cron tick skipped while the last run lives: one record, `event skipped`
- a run that no budget reaches: one record with its figures, unstruck (`[i008]`)
- a run on a box with no delegated cgroup: one record that says `unwatched`
- two entries of one stream, each with a budget: each record names its `invoke`, so each cost sits beside its own
  entry
- a run cancelled for `budget.sum`: one record, unstruck
- a run whose watch was killed: one record once recovered, never zero
- an append that fails (a full disk): the run is unaffected; stderr says the record was lost

## .break paths

- a refusal path that skips the run ledger · two invokers that each record one run · a crash
  before the append

## .gaps

- how long a record stays is bounded by the ledger's disk cap: `[i021]`

## .demo

`case=1` · `case=13`
