---
disputes: arch-hazards-maintenance/i003/nitpick.1, arch-hazards-maintenance/i003/nitpick.4
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F467: the verbs pass whichever guard failed, and a read fault is told

- **the fork:** two reads give their least answer where little is known: the cures of no guard are the verbs, and a docker with no config is at its default socket. refuse instead, or leave them?
- **taken:** leave both, a dispute of each
- reachable: no. neither start leads to the harm that is feared:
  - 1: `mech cures` can't be asked with no `--guard`, which commander refuses. and the verbs open no file and run no skill: they look, lift, or snooze. the `gitroot` that is followed is the dir the command itself runs in
  - 4: `getFileContentOrNull` gives null for a file that is absent alone. a permission fault, or a dir in its place, is thrown, so it never falls back to the default socket
- rational: no. the one way to an empty list is a `--guard` whose words can't be read, and our own dispatcher writes them
- relevant: no. F198 and F213 have the verbs pass for any guard that failed. with `[]`, a clone whose guard can't be told would have no call left to lift its denial by
- baseless: no. read in `invokeMech.ts` (`cures`, a required option), `getOneMechCureAnswer.ts`, `isMechCureCall.ts` (`isCommandOfCure`), and `getFileContentOrNull.ts` (its two errnos, `ENOENT` and `ESRCH`)
- reckless: no. what passes changes no more than a clone may change at any other time
- orphaned: no. none, since both are as they should be
- **confidence:** 90%. a docker config that is no json reads as none too, and docker itself would say so at the keeper's first call
- **where:** `getAllMechCures.ts`, `isMechCureCall.ts`, `getOneDockerSocket.ts`
- **verdict:** null
