# F13: `rhx upgrade` converges the record as init does

## .the fork

upgrade re-runs the role inits and the boot sync (`execUpgrade.ts`). S4 says only `rhx init` writes the record.

- (a) upgrade converges the record, as an init after a package bump
- (b) upgrade only reads it; the re-seed waits for the next `rhx init`

## .taken

lean (a), asked of the commander as blueprint Q1. under (b), the upgrade report could not name the dropped lenses.

## .rework

clean — one call site in `execUpgrade`.

## .confidence

75% — S4 reads "`rhx init`" literally, and upgrade is a second command.
