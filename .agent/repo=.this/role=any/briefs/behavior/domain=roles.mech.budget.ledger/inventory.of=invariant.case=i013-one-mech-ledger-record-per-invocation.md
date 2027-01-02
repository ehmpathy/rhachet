# i013 — one mech ledger record per invocation

## .statement

every invocation, budgeted or not, one that was refused too, on any trigg or by a direct call, appends exactly one record to the mech
ledger. every worktree on the box appends to the one ledger of the box, and each record names its `tree`. a read of it
is of this worktree, unless `--scope grove` asks for every one. each kind of record is used for one case (F340):

| kind | when |
|---|---|
| `invocation` | a skill was invoked. its `outcome` says how that ended: `ended`, `cancelled`, `timedout`, or `lost`; or `refused`, where a gate turned it away: a quarantine, a full `proc.width`, a full `budget.sum`, on any trigg, a cron's tick among them |
| `keeper-stop` | what a keeper kept up was ended by no invocation of its own: a breach of its box, by any key that strikes and limits the box (`[i008]`, F170, F329), which has a strike; or a full `budget.sum`, or a host out of ram, which has none (F325, F327) |
| `quarantine` | a quarantine was set, or lifted, and by whom |
| `ticks-missed` | ticks of a cron passed with its skill never invoked, as its last invocation was alive (`[i005]`), or no wake came. one record for all of them, which says how many (F67) |
| `event-refused` | a sock turned an event away, or gave up one it had kept, with no skill invoked (F126) |
| `upkeep` | work of the watch's own that is no one invocation's: the notices at a boot or a stop, a budget file read anew, a wake, or what a gate had node do for it. it says what that used, so no cost of the watch is out of sight (F339). `statistics` totals it, and `ledger` leaves it out (F387) |

where an invocation did not start, or did not end by itself, one word of a closed list says why (F172). the fields: `g005`. a stream's event ledger is another ledger, with a record per event (`[i018]`). a `repeat` and a
`filtered` event are not refusals, so neither leaves a record here.

## .baseline

one `rhx git.crew.poll` from `@:driver` appends one record:
`skill://repo=.this/role=any/skill=git.crew.poll · call · @:driver · cpu 312 ms · wall 1.4 s · depth 6 · ended 0`.

## .boundary cases

- an invocation no limit reaches: one record with its figures, so its author can price it
- an invocation on a box with no delegated cgroup: one record that says `unwatched`
- an event that waits for room: one `refused` record as it begins to wait, and one more only for a place it was given and lost to another. a place that frees for a peer leaves none for it (F311)
- an invocation whose process the kernel ended with no limit of ours met: one record that says `ended`, with its own exit, and `host-kill` beside it (F327)
- an event that fits two quarantined skills: one record for each, since each was invoked and refused
- an invocation whose watch was killed: one record once recovered, never zero, that says `lost`
- an append that fails (a full disk): the invocation is unaffected, and never stopped; stderr says the record was lost
- a fresh worktree: it has no figures; `cost` says so, and names `--scope grove`

## .break paths

- a start path that writes no record · a refusal that skips the ledger · two invokers that each record one invocation

## .demo

`case=1` · `case=13`
