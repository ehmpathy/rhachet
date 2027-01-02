---
disputes: mech-test-intent/i001/blocker.8, mech-test-intent/i001/blocker.9
---
# F256 — no role is without its mod for a moment

- **said less, since r011's i014**: the swap it reuses is two renames, so where a view changed there is an instant with no file, and a guard called just then denies once. what is promised is that the published form is never on in the mod's place
- **fork**: F252 has each init link its roles again. the link step on main clears a role's `briefs/` and `skills/` and links them to the package, so this repo's mod of that role is off till the render puts it back. where the render stops first, or the init
  runs from a subdir, it stays off, and a guard the mod mended crashes again
  - (a) link as today, and let the render put the mod back, moved nearer
  - (b) compare first, write only what differs, and never link over a dir that a mod made
  - (c) link to `node_modules/<package>` with no version in it, so no link ever dies: a new file still needs a link, and each consumer's links change, for less
- **taken**: (b)
  - `setRolesLinked` is the one way a link is made, by `--roles`, a bare init, an enroll, and an upgrade, under the lock that the mod view has already
  - a kind dir that a mod made is not touched by the link step: its record is given the new package's dirs, and the view is made anew beside it and swapped in, by the swap the mod view has, before the lock is let go
  - from the git root, wherever the init was run
  - `getOneRolePackage` is the one answer to "which package is this role from", for the link step and for the status alike
  - one operation writes the report lines of the link step, for `--roles` and `roles link` both
- **the rung**: constrain F252's step, and reuse the mod view's own swap. to eliminate F252 brings back a role whose link is dead, and a bare init that is no cure
- **a bonus**: `rhx init --roles` on main has the same gap today, and loses it
- **amends**: F252, F243
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%
- **where**: blueprint, contract 5, codepath f; usecase 15
- **verdict**: best-guessed 2026-12-30, from a peer review
