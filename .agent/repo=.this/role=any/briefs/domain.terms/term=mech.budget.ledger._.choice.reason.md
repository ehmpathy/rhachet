# domain.term.choice.reason: ledger

## .etymology

a ledger is a book of accounts: each record says what one act cost, and who it was for, so a sum can be drawn from any set
of them. that is the whole use of this record: a budget is priced from its figures, and a rank is a sum over it. the word
came with the code (#887). the class of its lines is `MechLedgerRecord`.

## .disputes

### dispute: `entry`, for one line of it — raised 2026-12-31 — status: RESOLVED (record)

- claim = a book of accounts has entries
- counter = `entry` also named a trigg, and the rest of rhachet says record: a sock's `MechSockEventRecord`, the passage record
- resolution = a ledger has records, in prose and in code (F394)

### dispute: `journal` — raised 2026-12-03 — status: RESOLVED (ledger)

- claim = it is an append-only record of what took place, in order
- counter = systemd's journal is a log of events that sits beside it on the same box; and a journal says what took place,
  not what it cost
- resolution = `ledger`

### dispute: `meter` — raised 2026-12-03 — status: RESOLVED (ledger)

- claim = it measures use
- counter = a meter is the instrument; the record of its reads is another concept. the word is also spent on grants
  (`git.commit.uses`)
- resolution = `ledger`

### dispute: `log` — raised 2026-12-03 — status: RESOLVED (ledger)

- claim = one line per invocation, appended to a file per day
- counter = a log says naught of cost, and is spent on stdout and debug output
- resolution = `ledger`

### dispute: one word for this and a sock's record of events — raised 2026-12-03 — status: RESOLVED (both, qualified)

- claim = two records under one word overload it
- counter = both are books of record, apart in what a record is: an invocation here, an event there. each has its boundary
  (`mech.budget`, `mech.trigg.sock`), so the word is qualified, never coined anew
- resolution = `mech ledger` and `event ledger` in prose. till 2026-12-30 the first of the two was said `run ledger`

### dispute: `run ledger` — raised 2026-12-30 — status: RESOLVED (mech ledger)

- claim = each record is of a run, so the ledger is named for what is in it
- counter = `run` is no noun of this domain (`term=mech.invocation`), and "invocation ledger" would be wrong too: a missed tick, a refused event, and the
  watch's own work are in it, and none is an invocation. what all of them are of is a mech. the verb that reads it is `rhx roles mech ledger`
- resolution = `mech ledger`; `run ledger` is forbidden

## .evidence

the two, told apart by what one record is:

| ledger | a record is | one per | found by |
|---|---|---|---|
| mech ledger | an invocation, a refused one too, or what the watch did beside them | box | when it ended, or its `slug` |
| event ledger | an event | stream, per worktree | its `exid`, per recipient |

an event with three tries is one record there and three here. a repeat adds none to either.

invariants: one record per invocation, a refused one too · never past its disk limit · a record that cannot be written never stops an invocation.
