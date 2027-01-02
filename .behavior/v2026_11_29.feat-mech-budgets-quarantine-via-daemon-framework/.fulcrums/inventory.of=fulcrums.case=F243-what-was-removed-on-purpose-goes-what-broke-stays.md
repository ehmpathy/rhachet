# F243 — what was removed on purpose goes; what broke stays

- **amended by F269**: while git is midway, a package's role whose dir is there is never `gone` but `none`
- **amended by F261**: a role of this repo's own is never asked "is it wanted": with no dir it reads `none`, proof to an init alone
- **amended by F256**: `getOneRolePackage` is the one answer to which package a role is from, for this and for the link step
- **fork**: F230 has a role with a fault keep its hooks. it reads a dir that is still there as "the role is still here". but to uninstall a package leaves its dir, with links that lead nowhere; so does a new version that drops the role. each would be
  "broken" for good, and its guard, whose skill is gone, would deny each call for good, `rhx init` or not
  - (a) let `rhx init --roles -<role>` pass as a cure: a clone could then rid itself of any guard that breaks
  - (b) ask what the repo wants: is this role still wanted here?
- **taken**: (b), one operation, `isRoleWantedHere`, by files alone, so the compile may ask it too:

  | the role's package | the role is |
  |---|---|
  | is installed, and its own `rhachet.repo.yml` names the role | wanted |
  | is installed, and that file no longer names it | gone |
  | isn't installed, and this repo's `package.json` names it | wanted: an install was cut short |
  | isn't installed, and `package.json` doesn't name it | gone: someone took it out |
  | either of the two files won't parse | wanted: no one can tell |

  a role of this repo's own is wanted while its dir is there.
  - **the hook sync prunes as it does today**, each author with no hooks declared, and spares two alone: a wanted role that is `unread`, and a wanted role whose package won't load. so a published role that drops its hooks loses them, and so does
    a role of this repo whose `mech.yml` is deleted
  - a link that leads nowhere, in a package that is installed, reads by that package's `rhachet.repo.yml`: it names a `mech.yml` for the role → `unread`; it names none → `none`
- **so a bare `rhx init` cures each of them**, and it passes a guard that broke already. `--roles -<role>` is left off the cures: it would let a clone take off a guard that is only broken
- **and a shared sock**: a role that is gone is no entry that can't be read, so its peers' events go on (F237)
- **the rung**: constrain, of F230's one answer
- **amends**: F229, F230, F237
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contract 5, codepath f; usecases 8, 9, and 15
- **verdict**: best-guessed 2026-12-30, from a peer review
