---
rework: clean
revoke: two-way
---
# F328 — a keeper's counter has its run's file, and the lock on it

- **superseded by F335**: a keeper takes no disk key in this work, so no counter outlives its run. what is below is kept for the followup, `.cascades/CL001`
- **amended by i035**: a file with a `breach` and no `counts` is settled too, so a gate ended between the two loses no strike. each fork of a gate that starts no program closes the lock, by `fork_with`; the counter alone keeps it, in a session of its own
- **fork**: the counter that stays with a kept server is a process of ours, and may be ended by a stray `kill -9`. each write of that server then fails, and no fact says so. and its `.breach` file was one more file that c writes and typescript reads. how is it known to be alive?
  - (a) a file of its own, with a lock of its own, beside the `.breach`
  - (b) the file and the lock of the run it began in, which each gate has already, and which each later gate and init looks at already
- **taken**: (b)
  - as its run ends, the counter goes on with that file: a `counts` line says for which box. a breach is one more line there, `breach`, and the `.breach` file is gone
  - lock free, name there, a `breach` line: the box is read, and struck or not by whose cap it was (F325)
  - lock free, name there, no such line: the counter is gone. the box is ended, `event: ended`, `why: counter-lost`, unstruck, told. the next run fills it anew
  - such a file has no place in a width, since its run is over
- **the box's line says whether it was filled with a fence**, and typescript and the gate both read it, by one case list. so each run in a box that began before its skill had a disk key has that key in `unkept`, not the first alone
- **why not (a)**: a second reaper, for a second kind of lock
- **the rung**: reuse, and one file less
- **what it costs**: two kinds of line in a run's file, and one field in the box's
- **amends**: F324
- **confidence**: 92%
- **where**: blueprint, contracts 14, 15, 20, codepath e; `a010`, `[i008]`, `[i013]`
- **verdict**: null
