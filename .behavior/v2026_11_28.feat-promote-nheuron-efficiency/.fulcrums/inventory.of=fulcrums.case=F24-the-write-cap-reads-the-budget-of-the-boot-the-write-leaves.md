# F24 — the write cap reads the budget of the boot the write leaves, never the one on disk

## .the fork
- (a) judge the count against the `budget.tokens` of the boot the write leaves, so a `boot.yml` write
  that raises the budget is judged against the raised one
- (b) judge it against the budget on disk, as nheuron does, so a raise must land before the content
  it makes room for, and a write that raises the budget and adds a brief at once is refused

## .taken
(a). the budget is the human's declaration, and a write to `boot.yml` is that declaration in motion. a
check that refuses a deliberate raise blocks the one cure the refusal names besides a trim. a raise
stays visible: it is a diff to `boot.yml`, reviewed like any other.

also in the same call: only a declared budget arms the write twin. a repo armed by a mod pin or a
`mech.yml` alone gets the stop sweep and no write rule, since it has no budget to cap at the write.

the cost: a behavior change from nheuron. a write that raises a budget past its own count passes where
nheuron refused it.

## .rework
clean. one line in `genBootCapVerdictOfWrite` picks which payload's budget to read.

## .confidence
85%. the stop sweep still measures every stop, so (a) adds no blind spot; the commander may prefer
nheuron's stricter read.

## .where
- `src/domain.operations/boot/genBootCapVerdictOfWrite.ts`
- `src/domain.operations/brains/getAllRepoThisRolesWithHooks.ts` (budget arms the twin; mods and mech do not)
- `blackbox/cli/boot.cap.write.acceptance.test.ts` ([t6.2])

## .verdict
open
