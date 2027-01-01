---
rework: clean
revoke: two-way
---
# F008: move the link tests off `src/`, or the ~55 temp writers, or none

## .the fork

- **the two** — `execRoleLink.integration` and `execRoleUnlink.integration` take `genTempDir` from `test-fns`
- **the helper** — `genTestTempDir` roots off `src/`, which moves its 14 callers at once
- **all** — every test file under `src/` that writes `.temp/` beside itself, about 55
- **none** — cure the writer, the build inside `[case5]`

## .taken

none. the temp dirs only decide whether the build runs; the writer is the build.

## .rework

clean.

## .revoke

two-way.

## .confidence

100%: ruled.

## .verdict

ruled by the wisher: move no test, cure the writer (vision § 1, part a).
