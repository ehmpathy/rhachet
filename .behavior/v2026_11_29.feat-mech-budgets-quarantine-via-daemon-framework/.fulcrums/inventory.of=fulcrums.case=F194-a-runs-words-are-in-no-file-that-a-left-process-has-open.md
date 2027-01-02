# F194 — a run's words are in no file that a left process has open

- **amended by F326**: the last MiB goes to `rhx` over the gate's stderr, and no file is made for it
- **amended by**: F214, the journal drops words past its own rate
- **fork**: `rhx` needs what a skill said on stderr, for its error. a pipe to `rhx` keeps it on wait as long as a kept process lives. a file, removed as the run
  ends, still grows unseen for as long as that process writes to it. so where does stderr go?
  - (a) a file with a cap: some process has to cut it, for as long as the kept one lives
  - (b) for a call, a pipe that the gate reads: it keeps the last MiB in memory, and writes that once the run is over. for a keeper, and for whatever
    systemd wakes, the user's own journal, which has a cap of its own and needs no reader
- **taken**: (b)
- **each run's words are found by the run's own name**, `journalctl --user --identifier rhachet-<run>`. systemd's `--unit` can't promise that: one unit serves
  several entries, and a run sits in a node of ours. a failed event's notice prints the command, beside what `rhx get` prints
- **the rung**: eliminate, of the file; reuse, of the journal
- **probed**, `rhx mech.words.probe`: a small C gate gives its child the journal as stderr. it is read back in 20 ms, and a kept process still writes there 3 s after
  the gate is gone
- **amends**: F143, where stderr was a file; F186, where the command named a unit
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%, probed
- **where**: blueprint, contracts 8, 13, 16, and 18
- **verdict**: best-guessed 2026-12-30, from a peer review
