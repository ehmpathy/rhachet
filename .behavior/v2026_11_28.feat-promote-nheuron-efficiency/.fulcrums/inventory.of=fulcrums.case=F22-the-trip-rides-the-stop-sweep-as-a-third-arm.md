# F22 — the trip rides the stop sweep, as its third arm

## .the fork
- (a) judge the trip at Stop, inside the extant sweep (`roles cost --all --when hook.onStop`): read the last
  hour of the ledger, findsert a marker per tripped line, print the notice once. a role's `mech.yml` arms the
  sweep, beside the `.this` budget and the mod pin
- (b) judge each run in the bash dispatcher, as nheuron does: a strike file per line, a trip the moment the
  third strike lands, the notice on the next Stop

## .taken
(a). the sweep is the one framework hook the rule allows, and it already fires on every stop, so the trip
needs no new trigger (`rule.forbid.framework-owned-hooks`, the corollary). the ledger already records every
run, so the strike is a read of it, never a second write on the hot path. a `mech.yml` is a human's
declaration (the role author priced the hook; a consumer unlinks or mods it away), so the arm meets the
rule's test; the rule's arms table names it in the same pr.

the cost: a trip lands at the next stop, not at the third strike, so a hook over its line runs for the rest of
one turn after it trips.

## .rework
clean. the trip, the marker body, and the lift are shared; (b) moves only where the strike is judged.

## .confidence
65%. the rule names "a third arm no human set" a blocker; this arm is set by a human, but the commander may
read the rule as closed at two.

## .where
- `src/contract/cli/invokeRolesCost.ts` (`genMechTripsOfStop`)
- `src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts` (the arm)
- `.agent/repo=.this/role=any/briefs/rule.forbid.framework-owned-hooks.md` (the arms table)

## .verdict
open — commander's call
