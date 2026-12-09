# inventory.of=seeds

| case | settles | landed |
|---|---|---|
| S1 | the intake is one per clone, because a transcript is one per clone | `1.vision.yield.md` open questions; F1 verdict |
| S2 | the intake is namespaced `CloneExchangeIntake`; one kept human turn is a `CloneExchangeIntakeRecord` | `src/domain.objects/CloneExchangeIntakeRecord.ts`; `src/domain.operations/clone/exchange/intake/` |
| S3 | the cli is `rhx clone intake get \| set`; no `read`, no `ack` | the cli; F9 verdict |
| S4 | a consumer's cursor moves by `set --as absorbed --for <consumer>` | `1.vision.yield.md` § the cli; F10 |
| S5 | the capture streams on a unix primitive, not the Stop hook; a consumer is a subscriber, not a hook | `1.vision.yield.md`; F21 |
| S6 | clones only; the clone's own process watches the transcript, with no tie to its socket server | `1.vision.yield.md`; F21 |
| S7 | one central cursor storage per clone, over the whole exchange, with filters and a threshold notice | `1.vision.yield.md`; the inventories |
| S8 | only the cursor is materialized; matched exchanges stream; the term is `ExchangeCursor`; a consumer is its socket | `1.vision.yield.md`; `[i008]` |
| S9 | one cursor per consumer, evaluated only while its consumer is live; constraints itemized | the inventories; F22 |
| S10 | the vision is rewritten, v1 archived, the route rewound | `.archive/v1.intake-on-stop/`; `1.vision.yield.md` |
| S11 | the mech quarantine contracts release first; this behavior builds on them, and tests fake them until then | `1.vision.yield.md` § dependencies; F23 |
| S12 | the exchange cursor terms are bound to `brain`, scoped to the clone; the why is a formal brief | `define.exchange-cursor-boundary-is-brain-scope-is-clone.md`; F33 |
