# F114 — a breach at night is read off the box by the next run, which writes the strike

- **amended by F329**: past `proc.depth` the kernel ends none, so the next run ends the box as well as strikes; and it is told by `pids.peak`, not by `pids.events`
- **fork**: no rhachet process lives when a kept process breaches at night. who writes the strike?
  (a) a daemon that watches; (b) the kernel ends the kept process at once, and the next rhachet run reads the count off
  the box and writes the strike
- **taken**: (b). rhachet runs no daemon (F47). the strike lands on the keeper and on the trigg that started it
- **what follows**
  - the next run is a call, a boot, a stop, or an init; each reads the box's count (`memory.events`, `pids.events`)
  - the box is a systemd slice, and it outlives its last process: with 0 processes it stays active and its count stands, through
    a `daemon-reload` too (`rhx mech.keeper.count.probe`, 2026-12-29, systemd 255, no root)
  - each kill's time is in the user's own journal, one line per kill (F132)
  - a count read twice is one strike: the read records the count it took
  - a reboot, or a slice that was stopped, starts the count at 0. so the read also records the boot's id, and a count lower
    than the last one is a fresh count, never a negative one
- **rework**: clean — no keeper exists yet
- **confidence**: 90%
- **where**: F112; the keeper catalog; `[i010]`
- **verdict**: best-guessed 2026-12-29 (S153); probed 2026-12-29
