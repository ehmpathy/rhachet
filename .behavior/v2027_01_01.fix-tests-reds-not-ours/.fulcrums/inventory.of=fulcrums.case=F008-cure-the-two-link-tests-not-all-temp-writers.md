---
rework: clean
revoke: two-way
---
# F008: move the two link tests off `src/`; itemize the other ~55 temp writers

## .the fork

- **the two** — `execRoleLink.integration` and `execRoleUnlink.integration` take `genTempDir` from `test-fns`, as handed
- **the helper** — `genTestTempDir` roots off `src/`, which moves its 14 callers at once
- **all** — every test file under `src/` that writes `.temp/` beside itself, about 55

## .taken

the two. they were handed by name; with #986's skip no temp writer can trigger a rebuild, so the others are hygiene (`.cascades/CL002`). a wider change than asked would be an overcorrect, unsaid.

## .rework

clean: the helper or the full move lands later with no change to what this pull builds.

## .revoke

two-way: test files only; no public contract.

## .confidence

75%. the essence of the ask may be "no test writes under `src/` at all", which the two alone do not reach.

## .where

vision § 1, part d and "the wider gap"; Q12.

## .verdict

null
