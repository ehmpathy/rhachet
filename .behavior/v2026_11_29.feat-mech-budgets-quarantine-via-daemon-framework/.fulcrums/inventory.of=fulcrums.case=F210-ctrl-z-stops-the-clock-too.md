# F210 — ctrl-z stops the clock too

- **fork**: ctrl-z reaches `rhx`, the gate, and the skill at once. a gate that stops with them has a wall whose clock goes on. at `fg` a sound run is ended, and struck
  - (a) the time counts, and never strikes: the run is ended all the same
  - (b) the gate doesn't stop. it stops its clock from that key until the group goes on
- **taken**: (b). the gate reads SIGTSTP and SIGCONT as it reads ctrl-c's. the shell still has its prompt back, since it watches `rhx`, which stops
- **the place in a width stays taken**: the run is alive, with its ram
- **probed**, `rhx mech.pause.probe`, 2026-12-30: 2 s of work under a wall of 3 s, 3 s suspended. a gate that stops: exit 124. one that stops its clock: the run goes to its end, exit 0
- **the rung**: constrain
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%, probed
- **where**: blueprint, contract 8, codepath a; `gate.signals`; usecase 12
- **verdict**: best-guessed 2026-12-30, from a peer review
