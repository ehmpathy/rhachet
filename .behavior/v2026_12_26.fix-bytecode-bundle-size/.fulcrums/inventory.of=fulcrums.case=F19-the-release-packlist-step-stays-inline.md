# F19: the release packlist step stays inline this round

## .the fork

- (a) move the `verify packlist` step of `.github/workflows/.publish-npm.yml` into a file, and test it against fixture pack json
- (b) leave it inline; name the gap in the yield; catch the move as a dream

## .taken: (b)

- the step runs before `npm publish`, so a wrong npm read of the `files` negation halts the release; no defect ships
- `publish.files` checks the same list with pnpm on every test run
- the move changes the release workflow and adds a file and a test, which ripples past this pr's diff (it fails CLEAN under scouts-honor)
- caught as `.dream/v2026_12_26.refactor.release-packlist-check-as-a-tested-skill.md`

## .rework: clean

the move is additive: the workflow pipes the same npm output into the new file.

## .confidence: 85%

## .where

`.reviews/peer/5.3.verification._.review.i003.20b651a8d50adc81f6.r010._.given.by_peer.enroll-verif-snapshot-coverage.md`, nitpick 1

## .verdict

best-guessed.
