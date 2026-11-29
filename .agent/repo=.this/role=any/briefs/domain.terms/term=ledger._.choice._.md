# domain.term: ledger

term.chosen   = ledger
term.kind     = noun
term.boundary = hook
term.synonyms.forbidden:
- log (the dispatcher's stderr and the test logs are logs; the ledger is a record of runs)
- history
- metrics
- receipts (each entry is a receipt; the set is the ledger)

## .what

the per-clone record of each priced run (a hook, a cron, a daemon): one jsonl entry per run, fits skip, deny,
or malformed rule, at
`<actor>/.mech/ledger/<UTC day>.jsonl`. the facts the price verdicts, the cost readout and the trip conclude from.

## .refs

- src/domain.objects/MechLedgerEntry.ts                (one entry)
- src/domain.operations/mech/asMechTripsOfLedger.ts   (the trip, concluded from the ledger)
- src/contract/cli/invokeRolesMech.ts                 (`roles mech ledger | cost`)
- bin/hooks.dispatch.sh                               (a hook's writer: one append per run)
- src/domain.operations/mech/setMechLedgerEntry.ts    (a unit's writer)

## .reason
- `term=ledger._.choice.reason.md`
