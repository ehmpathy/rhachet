# F30 — a producer's output type that a renderer reads stays named

## .the fork
- **inline**: `MechCostEvent`, `MechCostRole`, `MechTrialRun` / `MechTrialOutcome`, `MechUnitPollOutcome` inline on their procedures
- **named**: each stays a named export of the operation that produces it

## .taken
named. each is the output of one operation and the input of another: `asMechCostEventsOfRules` and `asMechCostRolesOfScene` feed `asMechCostReportLines`; `getOneMechTrialOutcome` feeds `asMechTrialRefusalWords` and the cli; `genMechUnitPoll` feeds the units cli. inline, the consumer would retype the shape, so two copies of one seam would drift. `rule.forbid.io-as-domain-objects` targets an input bag dressed as a domain object; these are plain types, declared in the file of the operation that returns them.

## .rework
clean: `ReturnType<typeof op>[number]` at each consumer.

## .confidence
80%.

## .where
`src/domain.operations/mech/{asMechCostEventsOfRules,asMechCostRolesOfScene,getOneMechTrialOutcome,genMechUnitPoll}.ts`

## .verdict
open.
