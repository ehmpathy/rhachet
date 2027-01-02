# F195 — a new width counts the runs that were there before it

- **amended by F302**: a skill's width counts those on the same trigg alone
- **amended by F284**: a start that waited counts against the width as it is then
- **fork**: 40 runs of a skill are alive, and no width is set, so none of them took a place. someone writes `width: 'TASK 4'`. how many more may start?
  - (a) four, since four places are free
  - (b) none, till fewer than four are alive
- **taken**: (b). a start counts the runs alive with no place among the first `width`, and tries that many fewer places. so it covers a width lowered from 8 to 4 too
- **amended by F223**: it takes any free place, then counts all that are alive, itself among them. to try "that many fewer" let in one too many, where the runs left sit on low and high places
- **to wait** it sleeps on those runs' own files, whose locks go as they end. so no part of it looks again and again
- **the rung**: constrain. every run already has a file that says which places it took
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 9 and 20
- **verdict**: best-guessed 2026-12-30, from a peer review
