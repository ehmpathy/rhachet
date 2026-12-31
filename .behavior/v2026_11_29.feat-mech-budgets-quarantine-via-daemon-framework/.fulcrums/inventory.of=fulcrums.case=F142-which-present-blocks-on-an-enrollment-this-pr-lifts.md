# F142 — this pr lifts each present block that a role, a hook, or the box can cause

- **amended by F274**: an `actors.yml` that can't be read still refuses an init and an enroll, as on main; the wisher is to be asked
- **amended by F235**: one more is lifted, the throw of `getAllHooksOfLinkedRolesForClaudeCode` in a repo with an `actors.yml`
- **amended by F230**: a package that won't load is named, and its hooks stay; they are not pruned
- **fork**: the code read found fifteen paths where an init, an enroll, or a boot is blocked today
  (`3.1.3.research.internal.product.code.prod.hooks.yield.md`, a to r). the vision names one, an absent role package. how
  many does this pr lift?
- **taken**: each one that `[i020]` covers:

  | today | after |
  |---|---|
  | a role that won't link or init: exit 1 (e) | named; the rest installs; exit 0 |
  | a hook sync fault: exit 1 (a), or a throw (f) | that hook is skipped and named; exit 0 |
  | one bad hook matcher refuses its whole role (g) | that hook alone is skipped |
  | a boot render fault: exit 2 or 1, and no hooks (b, c) | named; hooks are still synced; exit 0 |
  | a role's render fault throws in enroll (i) | that role is left out of the boot and named; the brain boots |
  | the dispatcher's own fault at `SessionStart`: exit 2 (o) | the same message, exit 1, which blocks naught |

- **left as is, and why**
  - a flag the caller mistyped, a repo with no `.agent/` or no role, a dead login, an unsupported brain, a brain cli below the
    floor: none is a fault of a role, a mod, a `mech.yml`, or the box, and no brain could boot past them
  - **a mod with a stale or refused brief**: main has lifted this already (#846, v1.55.1), and requirements 18 and 21 say so. it
    comes with the rebase
- **rework**: clean — each is one exit code or one catch
- **confidence**: 80%
- **where**: `[i020]`; `rule.forbid.blocks-on-enrollment`; `invokeInit.ts:386-390`; `invokeUpgrade.ts:104-107`
- **verdict**: best-guessed 2026-12-29
