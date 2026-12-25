# F26 — the delivery fact rides the say error's metadata

- fork: read `delivered` off the say error's metadata, or have the say pipe return a typed `delivered | refused | unknown` outcome
- taken: the metadata. the say pipe (`execCloneSay`, `sayClone`) already throws helpful-errors that carry `delivered` as metadata, and every say caller reads its failure as a throw. a typed outcome would change the say pipe's contract for every caller — the cli `clone say`, the enroll handoff, the brain set — which is out of this behavior's scope. the read is confined to one transformer, `isCloneSayFailureUndelivered`, and an absent or non-boolean fact reads as unknown, which keeps the pin: the safe side
- rework: dirty for this pr, since it reshapes a contract other callers rely on; clean as its own pr
- confidence: 75%; the typed outcome is the better long-term shape
- where: 5.1 execution, peer round i007, enroll-impl-arch-defects nitpick.4
- verdict: open
