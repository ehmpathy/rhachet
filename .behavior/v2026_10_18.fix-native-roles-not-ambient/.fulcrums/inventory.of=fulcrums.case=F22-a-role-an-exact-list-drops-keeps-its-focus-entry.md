# F22 — a role an exact `--roles` list drops keeps its focus entry

## .the fork

an exact `rhx init --roles architect` sets the record's package roles (case=1, amended), so a
focused `mechanic` leaves the record and is unlinked. its entry in the tracked
`actor.via.repo=ambient/roles.foci.json` (`{ mechanic: ['flow'] }`) is left in place.

- (a) leave the entry: it renders naught while mechanic is unlinked, and a later `+mechanic` widens
  and clears it, `+mechanic::<x>` replaces it
- (b) drop the entry with the role, so the foci record names only roles the record names

## .taken

(a). the entry boots naught, and both re-add paths overwrite it, so no human meets a surprise. (b) is
a second write path into the foci record from the role converge, which this pr has no wish for.

## .rework

clean — (b) is one filter in the record converge plus a clamp; no caller leans on the stale entry.

## .confidence

70%. a reviewer may read a stale entry in a tracked file as dirt, and ask for (b).

## .where

`blackbox/cli/init.focus.acceptance.test.ts` [case4] — asserts the unlink and the boot, and leaves
the foci entry unasserted.

## .verdict

settled by the director, 2026-12-13: an exact `--roles` list unlinks the roles it omits; the
wisher's amendment to requirements case=1 already rules it; concur.
