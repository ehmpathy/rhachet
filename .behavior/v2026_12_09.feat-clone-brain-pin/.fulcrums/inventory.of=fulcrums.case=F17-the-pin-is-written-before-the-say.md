# F17 — the pin is written before the say

- fork: write the pin only once the brain confirms the swap, or write it before the say
- taken: before the say. a pin written after would leave a window where a second swap lands first; written before, any swap that arrives mid-say meets it. the say verdict for a slash is `enqueued`, and the set tree says why that is a success (`enqueued, the client takes it at submit`). a failed say restores the prior pin, unless a newer writer moved it, and only when the failure PROVES non-delivery (`delivered: false`, e.g. `withheld`). a failure that proves delivery (`delivered: true`) or carries no fact (a wedge, a plain error) keeps the new pin, since the swap may have landed and an unpinned seat is the costlier wrong answer (`isCloneSayFailureUndelivered`, integration [t3], [t7], [t8])
- rework: clean; the write moves below the say in one op
- confidence: 80%; the brain-cli does not echo a confirmation rhachet can read, so a confirm-then-pin design has no signal to await
- where: 5.1 execution, peer round i005, enroll-impl-behavior-intent nitpick.4
- verdict: open
