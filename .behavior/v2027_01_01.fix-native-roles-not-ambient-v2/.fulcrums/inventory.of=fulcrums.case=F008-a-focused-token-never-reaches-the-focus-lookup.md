---
rework: clean
revoke: two-way
disputes: 5.1.execution.from_vision/i002/r008.nitpick.2, 5.1.execution.from_vision/i003/r001.blocker.1
confidence: 85%
verdict: null
---
# F008 — a token that carries a focus never reaches the focus lookup

## .the fork

`asRoleSlugsAmbientAtFocus` reads the recorded focus by the bare role slug of each input token. a peer lane
notes that an input token that already carries a focus (`mechanic::flow`) would be doubled, and asks for a
pass-through case or a guard.

- (a) dispute: the input is a list of role slugs and `repo/role` pins, cast from linked refs; a focus is
  added by this operation alone, so no caller passes a focused token.
- (b) concede: pin the odd case with a unit test, or guard the parse.

## .taken

(a).

- **reachable**: no. the two callers pass `asRoleSlugsOfRefsPinned` output, which is built from ref fields
  (`repo`, `role`) and carries no `::`.
- **rational**: no. a focused token can only come from an earlier run of this same operation.
- **relevant**: no. the contract of the operation is "each linked role, at its recorded focus"; a focused input is outside it.

a test that pins the doubled output would fix an accident into the contract.

## .orphaned

- baseless: no. i read both callers and `asRoleSlugsOfRefsPinned`, and none emits `::`.
- reckless: no. a wrong call costs one guard later, and no data is lost meanwhile.
- orphaned: no. none, the operation's docblock already says its input is each linked role.

## .rework

clean.

## .revoke

two-way.

## .confidence

85%.

## .where

`src/domain.operations/roles/focus/ambient/asRoleSlugsAmbientAtFocus.ts`.

## .verdict

(a), confirmed by the wisher on #966, 2027-01-01: F008 stands as taken. the input never carries a focus, so no guard and no test is added.
