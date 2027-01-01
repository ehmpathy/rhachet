---
disputes: ergo-acceptance-journey-coverage/i003/nitpick.11, nitpick.12, nitpick.15, nitpick.18, nitpick.24
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F519: the number of a case is its name, and not its place

- **the fork:** five suites carry cases whose numbers are out of order (`syncOneRoleHooksIntoOneBrainRepl`, `asEnrolledActorsHookSyncLines`, `getLinkedRolesWithHooks.triggs`, four of `mods` and `boot`, `test.under-unit-config`), two carry no labels (`findUniqueSkillExecutable`, `discoverSkillExecutables.roles`), and one has a given in a given (`roles.mech.walks`). a reviewer wants each renumbered, labeled, or lifted.
  (a) renumber and relabel all, with the snapshot keys that carry them; (b) leave each case its name, where a later case was written beside the one it is of
- **taken:** (b). a red case is found by its words and its label together, and a number is a name that stays: the snapshot keys, the notes of the review rounds, and the catalog's proofs (`[case3]`, `[case7]`) cite it. a renumber of some forty labels turns each of those to a wrong cite, for a gain of order alone
- reachable: yes. a reader may look for the next case, and find it out of place
- rational: no. the given/when/then shape is right in each, as the review says, and a renumber puts each old cite to the wrong case
- relevant: no. the rule asks that a case be labeled and found; it says naught of a gap in the order
- baseless: no. checked the six files for the order named, and the cites of `[case5]`, `[case7]`, `[case15]` in the catalog and the fulcrums
- reckless: no. a file may be renumbered in the change that touches it next
- orphaned: no. none, each case has its label and its words
- **confidence:** 60%. low, since two of the files carry no labels at all, and a label is cheap to add
- **where:** `src/domain.operations/brains/syncOneRoleHooksIntoOneBrainRepl.test.ts`, `src/domain.operations/mods/`, `src/domain.operations/invoke/`, `blackbox/cli/roles.mech.walks.acceptance.test.ts`
- **verdict:** null
