---
disputes: enroll-blueprint-arch-defects/i003/nitpick.1
confidence: 92%
verdict: null
---

# F189 — a box shut just after a lift opens by itself, so no second look is added

- **fork**: the third strike writes the marker, lets go of the locks, then shuts the box. a `del` that lands between the two leaves a masked box with
  no quarantine. (a) read the marker again under the box's lock; (b) as it is
- **taken**: (b), a dispute
- reachable: yes. the two acts are apart, by one settler's few ms
- rational: no. a `del` is run by whoever read of the quarantine, and the text that tells of it goes out after the box is shut (codepath c)
- relevant: no. it breaks no promise: "it starts fresh" is said of the next run, and that run opens the box. codepath e: "a `del`, or a run on a trigg that
  is not quarantined → `setMechKeeperBoxOpen` → unmask"
- baseless: no. read in contract 14 and codepaths c and e
- reckless: no. what was in the box is ended either way, since the third strike ends it
- orphaned: no. none: no rule misled the reviewer. the race is real, and the text did not say that it heals
- **the lock order it asks for** is said already, "a box, then its skill"; one clause now names the `del` too
- **revoke**: two-way
- **where**: blueprint, contracts 14 and 19, codepaths c and e
