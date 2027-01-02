---
disputes: ergo-snapshot-visual-blemishes/i002/nitpick.30
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F533: the help of our own tools has no snapshot

- **the fork:** twelve skills of this repo's own role came with this change. a reviewer asks for a snapshot of the help and of each refusal of them all.
  (a) a suite for each, or one for all; (b) a snapshot only where a wrong answer misleads
- **taken:** (b). the four that answer a question (`grep.tally`, `grep.words`, `word.swap`, `code.unused`) have their refusals in `grep.skills.integration.test.ts`, as a misspelled path read as "no match" there. the rest do one act on this repo, and a break of one shows at once to whoever ran it
- **why not (a):** the help is the header of the file itself, so a snapshot of it is a second copy of each comment, and a resnap at each edit
- reachable: yes. a word of a help could drift
- rational: no. the words sit in the file they tell of, and no program reads them
- relevant: no. no consumer of rhachet gets these skills: `.agent/repo=.this` is not in the package
- baseless: no. checked `grep.skills.integration.test.ts` and its snapshot, and the list of new files against main
- reckless: no. a suite can be added to any of them later
- orphaned: no. none, a tool that misleads gets its case in `grep.skills.integration.test.ts`
- **confidence:** 75%. main has such snapshots for some of its own skills
- **where:** `.agent/repo=.this/role=any/skills/`
- **verdict:** null
