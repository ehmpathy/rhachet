---
disputes: mech-test-intent/i001/blocker.8, mech-test-intent/i001/blocker.9
confidence: 92%
---
# F252 — every init links its roles again

- **amended by F275**: where the role's package isn't installed at all, the fix is this repo's own install, never an init
- **amended by F256**: it writes only what differs, and never links over a mod
- **fork**: under pnpm a role's link has its package's version in it. an install that ran no `prepare` leaves that link dead, or on the old version. a fault, a guard's denial, and a stop all say to run `rhx init`, and a bare one links no role, on main and
  in our plan alike. so the fix we print does naught, and where the role has a guard over every tool, no clone can get out
  - (a) print `rhx init --roles …` in place of the bare one: a longer command to let past a broken guard, with names a clone must know
  - (b) every init links each linked role again, before it reads aught
- **taken**: (b), by `setLinkedRolesLinkedAnew`: each role with a dir here that `isRoleWantedHere` says is wanted, by the same steps as `--roles`, less the role's own init commands
  - it runs before the hook sync and the compile, so both read the version that is installed
  - a link that leads where it should is left as it is. one line per role whose link changed, and none for the rest
  - a package that won't load: named, exit 0, and what that role had stays (F230, F243)
  - `execRoleLink` works from the git root, in place of the dir someone stood in
- **a package that names a `mech.yml`, with no link to it here, is `unread`**, never `none`: a role whose new version is the first to have one says so till an init, in place of no word at all
- **the rung**: reuse. with an `actors.yml` a bare init does link on main; now each repo has that
- **amends**: F216, F225, F230
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contract 5, codepath f, the file tree; usecase 15
- **verdict**: best-guessed 2026-12-30, from a peer review
- relevant: no. `unchanged` is the approved report (F252, F256), where a link re-made each time said `updated`.
- baseless: no. read `setLinkInPlace` and its new suite, and the yield's line that a file that did not change reads `(unchanged)`.
- reckless: no. a snapshot line is restored by one edit, and `setLinkInPlace.integration.test.ts` pins `created`, `unchanged`, and `updated`.
- orphaned: no. none, a link that leads elsewhere still reads `updated`, asserted in that suite.
