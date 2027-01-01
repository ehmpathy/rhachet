---
disputes: arch-opport-decomposition/i002/nitpick.15, arch-opport-decomposition/i002/nitpick.18, arch-opport-decomposition/i002/nitpick.19, arch-opport-decomposition/i002/nitpick.20
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F448: a split that is there already is not made twice

- **the fork:** four concerns ask that a part be a function of its own. each is one, local to its file. export it too?
- **taken:** leave each as it is
- reachable: no. what each says is inline is a function with a name today
- rational: no. no one outside its file asks for any of the four
- relevant: no. an export with no user widens a contract for naught, and one file has one exported operation here
- baseless: no. each was read:
  - 15 `asMechKeeperBreaches`: `getAllLeaks` is apart, and `MECH_BOX_TRACES['iron.ram.size']` composes it, which is what the concern asks for
  - 18 `isMechCureCall`: `isCommandOfCure`, `getAllRootsOf`, and `asPathRealOrNull` are apart. its own tests reach each kind of cure by a real ask
  - 19 `getAllMechNoticesOfEventsWait`: `asCure` takes `{ pair, cause }` and the look, and `asCureOfRoom`, `asCureOfAlive`, and `asCureOfUnseen` are apart. all those read is in the look. the one lock check is in `isPairAtWork`, apart too
  - 20 `getAllMechNotices`: its title says it ignores the readers that `MECH_NOTICE_KINDS` declares. `getAllOfKind` calls `MECH_NOTICE_KINDS[kind].read(look)`. that one and `isForClone` are apart, and the body is a loop and a filter
- orphaned: no. none, since no work is left behind
- **confidence:** 90%
- **where:** the four files above
- **verdict:** null
