# F193 — a process left behind strikes, whichever event it had

- **fork**: `--strikes no` tells the gate that a run is no fault of its skill's: a run of many events, or a try that isn't the last. a skill exits 0 there, and
  leaves a daemon. is it struck?
  - (a) no: such a skill leaks a process at every event, and is never quarantined
  - (b) yes, at once
- **taken**: (b). a budget may be broken by one bad event. a process left behind is the skill's own fault, whatever it was given
- **the rung**: constrain. the flag now covers the keys alone
- **amends**: F180
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contract 8, codepath c; `[i008]`
- **verdict**: best-guessed 2026-12-30, from a peer review
