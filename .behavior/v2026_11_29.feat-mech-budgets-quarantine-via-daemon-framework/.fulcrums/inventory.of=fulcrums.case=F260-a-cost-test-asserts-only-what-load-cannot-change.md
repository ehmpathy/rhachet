# F260 — a cost test asserts only what load can't change

- **fork**: two tests asserted a time: 60 ms for the notices, and 10 ms more for a budget (F125). the wish says "no test may depend on the host box load". on a busy runner either could be red with no defect
  - (a) a wider bound: it proves less, and a box can be busier still
  - (b) assert what load can't change, and read the time by hand on an idle box
- **taken**: (b)
  - the notices: with a full ledger and with an empty one, the same files are opened, and not a byte of the ledger is read. that is what would make them slow
  - the gate: 200 runs with a budget and 200 with none, by turns, and at the median of the pairs at most 10 ms more cpu, from the test's own cgroup. the same is asserted with every core kept busy
  - the wall time is printed, never asserted. the playtest reads it on an idle box, which is what the criterion speaks of
- **the rung**: eliminate the two asserts on time
- **amends**: how F125 is proven. its promise stays: at most 10 ms, on an idle box
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, the test tables and the proof table; usecase 1
- **verdict**: best-guessed 2026-12-30, from a peer review
