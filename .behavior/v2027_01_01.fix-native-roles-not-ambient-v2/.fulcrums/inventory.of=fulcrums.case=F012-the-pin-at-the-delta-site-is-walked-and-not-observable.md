---
rework: clean
revoke: two-way
---
# F012 — the pin at the delta re-derive site is walked and clamped

## .the fork

the pin at `syncBootsForBrainDirs.ts` line 121 feeds `setDeltaActorsOndisk`. a first walk, a delta actor over
an ambient set that does not move, stayed green with the pin reverted: a re-derive to the same set writes
no record, so the walk could not see the pin.

- (a) keep the pin, and clamp it with a case where the ambient set moves
- (b) remove the pin

## .taken

(a): [case4] of `init.native-roles.acceptance.test.ts` enrolls a delta actor with `--roles -any` over two
package roles of the slug `surfer`, then runs `init --roles -beta/surfer`, which drops one from the ambient
set. the delta actor re-derives, and its recorded roles are exactly `['alpha/surfer']`. with the pin at line
121 reverted to bare slugs and rebuilt, the recorded roles read `['surfer']`, the bare slug that expands to
the native role too: the case goes red. with the pin restored, 25 pass.

the reviewer's first assertion (`not.toContain('surfer')`) was blind in a scenario where the record goes
pinned and expanded; the exact set is the clamp.

## .rework

clean.

## .revoke

two-way.

## .confidence

90%: the clamp bites on revert.

## .where

`src/domain.operations/init/boots/syncBootsForBrainDirs.ts:121`, `blackbox/cli/init.native-roles.acceptance.test.ts` [case4].

## .verdict

ruled (a), by measure.
