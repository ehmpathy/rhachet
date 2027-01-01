---
rework: clean
revoke: two-way
disputes: mech-given-when-then/r007/nitpick.1
confidence: 80%
verdict: null
---
# the style of the test harness predates this change

- claim of the reviewer: the unit suite keeps a data table instead of given/when/then (nitpick.1), a few `when` blocks only assert, since the act runs in the `given` (nitpick.2), and the shared result rides on `useBeforeAll` in place of `useThen` (nitpick.3).
- taken: dispute, all three. the reviewer itself grades each low, names that the rule calls given/when/then "expected" (not required) for unit tests, and finds no trigger of the enforcement (no repeated expensive call, no `let` that shares a result). the harness of `asRoleSlugsAmbientAtFocus.test.ts` and the `useBeforeAll` form of the extant suites predate this change, and the new cases follow them, as every peer case of the file does.
- reachable: no. no defect of behavior can arise from the form of a harness, and the reviewer names none.
- rational: no. the chance of a missed regression from the form is nil, since each case asserts the same output in either form.
- relevant: no. the change adds two cases to a table and follows each suite's own form; a rewrite of each extant suite's form is a change of its own.
- baseless: no. the extant suites and the rule text were read.
- reckless: no. a wrong call leaves a stylistic nitpick in place, and no data is lost.
- orphaned: no. none, the dispute leaves no work behind.
- rework, clean: a rewrite of a form in a few files.
- revoke, two-way.
- confidence 80%: the wisher may want a form change in the files this change touches.
