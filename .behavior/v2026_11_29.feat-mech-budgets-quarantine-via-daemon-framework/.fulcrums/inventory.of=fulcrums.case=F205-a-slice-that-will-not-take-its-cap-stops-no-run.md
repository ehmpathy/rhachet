# F205 — a slice that won't take its cap stops no run

- **fork**: a start finds that a slice has an old cap, and asks `mech slice` for the new one. systemd is slow, or says no. then what?
  - (a) wait for as long as it takes: a stuck systemd stops every run of the role
  - (b) refuse the run: a fault of the box, laid at the skill's door
  - (c) wait `sliceWait`, 5 s, then run, with that key in the record's `unkept`, and one line that says so
- **taken**: (c), as for any limit a box can't keep (usecase 16). the failure is noted, and for a minute no start waits on that slice again; the first one after that asks. else a stuck
  systemd would put 5 s on every call and every hook of a repo with a keeper
- **a keeper whose box can't be made at all**: its run goes on in a plain node, under `time.*`, `iron.*`, and `proc.depth` of the run alone, and what it leaves is told of as a
  container outside its box is
- **5 s**: a reload took 2.3 s on a busy box, probed (F196)
- **the rung**: constrain
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 14 and 18
- **verdict**: best-guessed 2026-12-30, from a peer review
