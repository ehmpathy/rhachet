# F34 — the measure run spawns the dispatcher itself

## .the fork
- **seam**: `genMechMeasureRun` takes `context: { spawn }`, so a test can stand in a fake runner
- **communicator**: it stays the raw i/o leaf that spawns bash; its decode half is a pure transformer

## .taken
communicator. `genMechMeasureRun` does one act: it runs the real dispatcher once on one payload and reads back its trace and its `times`. that is the communicator grain (`define.domain-operation-grains`): the raw i/o boundary, proven by an integration or acceptance test, never a unit test with a fake. the logic a reader must simulate lives in `asMechMeasureRunOfOutputs`, which is pure and has a unit suite. the run itself is proven where it matters, by `roles mech measure` in `blackbox/cli/roles.mech.acceptance.test.ts`: a fit, a misfit, the json form, and a stock mismatch. a fake spawn would prove the fake. the measure exists to judge the dispatcher a seat really runs.

the trial (`getOneMechTrialOutcome`) is different: it is an orchestrator with a judgement (net of baseline, over the line, a loaded box), so it gained `context?: { runOnce; isBoxLoaded }` and a unit suite.

## .rework
clean: one optional context field and its use.

## .confidence
75%.

## .where
`src/domain.operations/mech/genMechMeasureRun.ts`

## .verdict
open.
