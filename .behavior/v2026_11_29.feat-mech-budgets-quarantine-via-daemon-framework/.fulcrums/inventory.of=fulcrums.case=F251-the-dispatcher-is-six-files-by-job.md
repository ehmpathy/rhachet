# F251 — the dispatcher is six files, by job

- **amended 2026-12-30, by a peer review**: a rule's subshell drops each function of ours, as it drops our variables; and the parity test that reads this file's text reads each part from where it moved to
- **fork**: `bin/hooks.dispatch.sh` is 600 lines, and this work gives it some ten jobs more
  - (a) one file, longer
  - (b) one file per job, read in by the first
  - (c) many files in the source, joined into one by the build: a step more, and what runs is in no file that a person edits
- **taken**: (b). `hooks.dispatch.sh` stays the one that is started, by the four words of today. it reads in `bin/hooks.dispatch/{rules,runs,verdicts,merge,tell}.sh` before it reads the event, and then opens none again
  - `verdicts.sh` is the table of contract 8 for hooks, and naught else, so a case list runs through it with no event
  - a part that isn't there, as after an install that was cut short: exit 1 on each event, shown to the person with the install to run, and no call is denied. so it reads as a dispatcher that isn't there at all does today, where bash ends by 127. to deny
    would lock the clone out for good: the cure is an install, and that is a tool call too
- **the rung**: constrain
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, the file tree under `bin/`
- **verdict**: best-guessed 2026-12-30, from a peer review
