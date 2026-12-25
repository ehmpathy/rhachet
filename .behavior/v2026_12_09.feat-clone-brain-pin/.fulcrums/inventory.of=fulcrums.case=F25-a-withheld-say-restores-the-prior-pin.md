# F25 — a withheld say restores the prior pin

- fork: keep the pin on any failed say, and drop the restore chain; or restore the prior pin when the say proves non-delivery
- taken: restore on proven non-delivery. the lock does make the write-first order moot for a routed swap, as the reviewer reads. but the restore does not exist for that window. it exists so a withheld say (`delivered: false`) never leaves a pin on a choice the brain never took. with no restore, `clone brain get` would read `pinned to <new>` on a seat that still runs the old brain, and a supervisor that trusts the pin would be misled. the restore now fires only on proven non-delivery (`isCloneSayFailureUndelivered`), so the reviewer's defect 1 is closed without the drop
- rework: clean; the restore is one call inside the catch of `setCloneBrainChoice`
- confidence: 80%; the restore costs several operations and an `onRestoreFault` hook, which is real weight for a rare path
- where: 5.1 execution, peer round i007, enroll-impl-arch-defects nitpick.3
- verdict: open
