# r8 blocker.1 — the diff markers sit in the review's target block, never in the file

r8 blocker.1 reports `getRolesUnlinkedFromSlugs.ts` as a file that holds `@@ … @@` hunk markers
and a stray `isBrainsRepo` statement from `getPrepareCommand.ts`. the review itself names the
tell: the block closes with `</target.diff>` where it opened as `<target.file>`. two blocks were
spliced in the prompt.

## .the evidence

- the file on disk compiles: `rhx git.repo.test --what types --mode apply` passes over the branch
- a scan for hunk markers under `src/domain.operations/init` (`rhx grepsafe --pattern '^@@'`)
  returns `0 matches`
- the file has since been renamed `delRoleLinksFromSlugs.ts` (r4/r3 concessions). its whole body
  is one guard, one read of the linked set, one map to targets, and one unlink — no stray
  statement, no marker
- the `isBrainsRepo` line lives in `getPrepareCommand.ts`, where it belongs

## .the verdict

a harness splice, not a defect in the file. no repair is owed; the rename means the next round
reads the file under its new name in a fresh block.
