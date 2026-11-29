# F28 — the 48-case births suite is ported case for case

## .the fork
- **verbatim**: ship nheuron's bash files (`tool.measure.sh`, `mech.yml.parse.sh` MP_VERSION 2, `roles.mech.quarantine.sh`, `mech.ledger.tick.sh`) into `bin/`, so the suite runs as written
- **port**: build each behavior on this tree's mechanism (#875: one ts parser of `mech.yml`, bash only on the dispatch hot path, the `roles mech` verbs), and port each case onto those contracts

## .taken
port. #875 retired the bash parser and the bash verbs by design: one parser, each refusal at `file:line`. a second bash parser beside it would be two truths of one `mech.yml`. so each case keeps its claim and changes its door: `mp_parse` → `asMechFileOfYamlText`, `tool.measure.sh births|census` → `roles mech` verbs, `tm_wrap` → the wrap `bin/rhx` puts around a skill run.

three cases test bash bytes, not behavior, and are recast to the claim each proves:
- part 1 case7 (the director copy is byte-equal to the bin parser): a consumer reads the one parser; the director copy retires with the local patch (#877 `the retire`)
- part 8 case1 (the clean wrap costs 73 traced lines): recast as a bound on the wrap's own cost
- part 9 (each enforcement red when one string of the bin is cut): recast as a clamp per enforcement, red with its mechanism cut

## .rework
dirty. if the commander wants the suite verbatim, the bash files land beside the ts parser, and every port case is thrown away.

## .confidence
65%. the ask says "its 48-case suite green", which a reader may take as the file as written.

## .where
the peer pr of F27.

## .verdict
open — the commander's call.
