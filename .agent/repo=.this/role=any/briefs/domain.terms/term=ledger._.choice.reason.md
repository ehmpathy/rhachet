# domain.term.reason: ledger

## .etymology

`ledger` is the word of #859 and of nheuron's patch: an append-only book of entries, each a fact, that later reads
total and judge. `log` was rejected: this repo already says log for diagnostic output a human reads (hook
stderr, `.log/` test output), and a ledger entry is a fact a verdict rests on, never a diagnostic line.
`metrics` was rejected: it names derived numbers, and the ledger keeps the runs, from which the numbers are
derived.

## .disputes

none.

## .evidence

per `philosophy.entities-are-materialized-from-events`: the ledger is the record; `within` / `over`, the cost
readout and each quarantine marker are its conclusions. an entry (`MechLedgerEntry`): `{ mech, at, event, exit,
cpu, wall, delegated, struck, load1, cut }`. one writer per kind (the dispatcher for a hook, `setMechLedgerEntry`
for a unit), one append per run; a ledger that cannot be written is skipped, never a refusal.

invariants:
- an entry is never edited; a lift writes a `#since` floor rather than delete runs
- a verdict over a line reads only its clean runs, so a cut run never prices a line
