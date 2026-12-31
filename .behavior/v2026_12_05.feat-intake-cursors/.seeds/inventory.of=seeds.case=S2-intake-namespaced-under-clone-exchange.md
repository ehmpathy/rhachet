# S2 — the intake is namespaced as `CloneExchangeIntake`

## .said

why is intake not namespaced? CloneExchangeIntake ?

didnt we have an extant namespace to fit this under

or a BrainExchangeIntake

whichever

ensure all the dobjs and dops are properly namespaced

IntakeRecord, IntakeCursor, Intake*  ; w/ all Intake === CloneExchangeIntake

## .settled

- the namespace root is `CloneExchangeIntake`; every dobj and dop of the intake carries it in full
- one kept human turn is a `CloneExchangeIntakeRecord`; a consumer's place in the intake is a `CloneExchangeIntakeCursor`
- the operations live under `src/domain.operations/clone/exchange/intake/`, named from the broad noun down

## .landed

| where | what |
|---|---|
| `src/domain.objects/CloneExchangeIntakeRecord.ts` | the record dobj |
| `src/domain.operations/clone/exchange/intake/` | every intake operation |
