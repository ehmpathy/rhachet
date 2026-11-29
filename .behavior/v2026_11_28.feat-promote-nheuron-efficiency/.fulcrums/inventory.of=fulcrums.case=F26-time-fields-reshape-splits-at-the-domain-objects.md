# F26: the time-field reshape splits at the domain objects

## .the fork

`rule.forbid.unit-suffixed-time-fields` bars a unit in a time field's name on any shape. the self-review for
conventions found two kinds in this pr:

- **two domain-object fields this pr adds**: `MechQuarantineMarker.breachWindowS` and `MechLine.timeoutSeconds`
- **the epoch-number times of the mech operations**: epoch-second and epoch-ms inputs (`nowS`, `atS`, `nowMs`,
  `atMs`, `pollIntervalS`, `windowS`, `timeoutMs`, `cpuS`) through the trip, the poll, the strike, the verdict,
  the marker writers and the intake lock; plus `MechLedgerEntry.cpu`/`wall` as raw ms, which the bash dispatcher
  writes to the ledger wire

either reshape all of it here, or reshape the domain objects here and give the operation times their own pr.

## .taken

the domain objects take `IsoDuration` here (`breachWindow`, `timeout`), and so does the `roles mech measure
--output json` run (`cpu`, `wall` as `{ milliseconds }`), since no bash reads that shape. each is cast at its parse boundary
(`asMechQuarantineMarkerOfJson` reads `window_s`, `asMechFileOfYamlText` reads `timeout:`), so the wire stays
byte-equal. the operation times ride a dedicated pr, scoped below.

## .why

the domain objects are cheap and clean: ~10 files, no wire change, proven by types plus 167/167 mech units.
the operation times clear the bar of `rule.forbid.deferrals-short-of-a-dedicated-pr`. they re-shape the arithmetic
of every mech verdict (~40 files), change a wire format the bash hot path writes and the nheuron fork reads, and
reach `HookDispatchRule.timeoutSeconds`, which main already ships across the dispatch subsystem.

## .the dedicated pr, bounded

title: `refactor(mech): keep every mech time as IsoTimeStamp or IsoDuration, cast at the ledger and marker wire`

- inputs `now*`, `at*`, `*Interval*`, `window*` → `IsoTimeStamp` / `IsoDuration`, through `src/domain.operations/{mech,intake}`
- `MechLedgerEntry.cpu`/`wall` → `IsoDuration`, cast in `asMechLedgerEntryOfJsonLine`; the jsonl keeps ms
- `MechLine.cost.time.wall` → `IsoDuration`, cast in `asMechFileOfYamlText`; it is the bound each ledger `wall`
  is judged against, so it moves with the ledger fields, never alone
- `MechRecordLine.breach.windowS` → `window: IsoDuration`; the record is compiled, so no stored byte moves
- `HookDispatchRule.timeoutSeconds` → `timeout: IsoDuration`, through `src/domain.operations/brains/dispatch`
- no change to `bin/hooks.dispatch.sh` or to any jsonl or marker byte

## .rework

dirty: the deferred half re-shapes contracts across many callers. the half taken here is clean to revert.

## .confidence

75%. the split line (domain objects vs. operation times) is a judgment. the commander may want the whole reshape
in this pr.
