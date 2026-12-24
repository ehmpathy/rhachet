# F11 — a peer concern on a file the rebase dropped is out of scope

- fork: round r003 of `mech-decode-friction` ran over the pre-rebase diff, which carried the declapract upgrade. three of its concerns, and part of a fourth, name files only that upgrade touched: `src/.test/assets/database/useTestdbPortOverride.ts`, `src/.test/useWakeOfTestdb.ts`, `src/.test/useWakeOfLivedb.ts`, `jest.integration.env.db.ts`. the driver could repair them here, or dispute them as outside the wish
- taken: dispute them. the branch was rebased onto `origin/main` with only the pin feature (director call, 2026-12-24); `git diff origin/main...HEAD` names none of these files, so a repair here would smuggle an unrelated change into the pin pr. the upgrade lives on `beav/declapract-upgrade-0.50`, where its own review owns them
- the parts of the same concerns that name pin files were conceded and fixed in this round
- rework: clean; the concerns can be repaired on the upgrade branch with no change here
- confidence: 95%; the diff is the evidence
- where: 5.1 execution, peer round after the rebase
- verdict: open
