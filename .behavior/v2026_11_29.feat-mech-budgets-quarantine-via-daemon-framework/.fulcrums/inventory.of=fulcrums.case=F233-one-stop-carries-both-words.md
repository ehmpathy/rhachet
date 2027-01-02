# F233 — one stop carries both words

- **amended by F239**: a peer hook's own json is joined in too
- **fork**: at a stop, what only the person can fix goes out as a `systemMessage` with exit 0. where any stop hook refuses, the dispatcher exits 2 with stderr alone, so that json is dropped. a clone on a route is refused at nearly each
  stop, so its person would never be told
  - (a) wait for a stop that no one refuses: on a route that may be hours
  - (b) say it to the clone, on stderr: it can't act on it, and would try
  - (c) one json that has both
- **taken**: (c). where a refusal and a word for the person are both due, the dispatcher prints `{"decision":"block","reason":"<each refusal's text>","systemMessage":"<the person's>"}` and exits 0. a refusal alone stays exit 2, and a word
  alone stays as it was
- **a notice that is told once goes only after it was printed.** `mech notices` names the files of those it told, and the dispatcher removes them as its last act. so one that dies in between tells it twice, and never not at all
- **a process that a clone's own shell left** (F24) goes the same way: to the person, and it refuses naught
- **probed**: `rhx hooks.stop.words.probe`, on claude 2.1.330. one stop, one json with all three fields, exit 0: the stop was refused, the clone did what `reason` said, and the `systemMessage` came out as a message of the system's own,
  in no text the clone was sent. a case in the real-brain shard keeps it so
- **the rung**: reuse, of the dispatcher's own json
- **amends**: F140, F165
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contract 16, codepath b; usecase 14
- **verdict**: best-guessed 2026-12-30, from a peer review
