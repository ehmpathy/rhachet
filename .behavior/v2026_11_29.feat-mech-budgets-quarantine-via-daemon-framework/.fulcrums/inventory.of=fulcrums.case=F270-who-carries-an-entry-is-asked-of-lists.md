# F270 — who carries an entry is asked of lists, never of a role's dir

- **amended by F274**: the list is read by `getOneActorExpandedOfRepo`, has a declared role that isn't linked too, and any failure to expand it is no answer, never a throw
- **fork**: the tree's roles were read from the linked dirs. with an `actors.yml`, those dirs have the union of every actor's roles, so a role that only `@foreman` declares would tick with no foreman alive. main's own answer for the tree is that file's `ambient:` actor, but it is a tracked file, so a
  checkout may have a role off it, and a typo may hide it whole
  - (a) leave it by dirs: wrong against `[i012]`
  - (b) by main's list alone: a role off the list for a moment reads as carried by no one, which is proof to an enroll
  - (c) by main's list, and each unit says which of its entries were the tree's as it was installed
- **taken**: (c)
  - `getAllRolesOfTree`, over main's `getAllRepoActorRoleRefs`: no `actors.yml`, each linked role; with one, its `ambient:` roles; one that won't parse, no answer
  - a unit marks such an entry `tree`. one that is so marked and off the list now is `unseen`, and an init alone may take it off, once it can read the list
  - a clone's roles are its actor's own list, written as it enrolled, which no checkout changes
  - an entry that no one carries is `uncarried`. `gone` is said of a role alone
- **the rung**: reuse, of main's operation; the exception F261 had for a role that reads `none` is removed, since a list and not a dir now says who carries it
- **what it costs**: one more word per entry in a unit's file
- **amends**: F192, F261, F266
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 5, 12 and 13; usecase 9; matrix 8; `[i012]`
- **verdict**: best-guessed 2026-12-30, from a peer review
