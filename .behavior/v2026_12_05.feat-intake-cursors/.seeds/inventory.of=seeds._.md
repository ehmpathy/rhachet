# inventory.of=seeds

| case | settles | landed |
|---|---|---|
| S1 | the intake is one per clone, because a transcript is one per clone | `1.vision.yield.md` open questions; F1 verdict |
| S2 | the intake is namespaced `CloneExchangeIntake`; one kept human turn is a `CloneExchangeIntakeRecord` | `src/domain.objects/CloneExchangeIntakeRecord.ts`; `src/domain.operations/clone/exchange/intake/` |
| S3 | the cli is `rhx clone intake get \| set`; no `read`, no `ack` | the cli; F9 verdict |
| S4 | a consumer's cursor moves by `set --as absorbed --for <consumer>` | `1.vision.yield.md` § the cli; F10 |
