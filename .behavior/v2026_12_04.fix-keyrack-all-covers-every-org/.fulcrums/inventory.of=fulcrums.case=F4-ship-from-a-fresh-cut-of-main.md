# F4 — the fix ships on this branch moved onto `main`, without the prior practs/deps commits

- **the fork**: this branch sat 32 commits behind `main` (v1.51.1 vs v1.55.1) and carried three
  commits from 2026-11-29/30, unrelated to the wish — `feat(practs)` declapract 0.50.0, `cont(deps)`
  type-fns 1.22.0 · helpful-errors 1.7.7 · domain-objects 0.35.0, `cont(cicd)` shard steps — plus
  uncommitted dep, husky, and actor-dir changes from before the route. either ship them all in one
  PR, or ship only the keyrack fix on top of `main`
- **measured**: `main` already holds declapract 0.50.0. the three commits touch none of the fix's
  files, and every module the fix imports exists on `main`. with them in scope, the peer lanes'
  `since-main` diff is 301 files / 28k lines — reviewers would grade work that is not this wish
- **taken**: move this branch onto `origin/main`, the fix carried as uncommitted work. the three
  commits stay reachable at `beav/fix-keyrack-all-covers-every-org.prior-deps`; the pre-route
  uncommitted changes sit in a tagged stash, its SHA recorded below. the branch was never pushed
- **rework**: clean — `git reset --keep` back to the backup ref, `git stash apply <sha>`
- **confidence**: 80% — the dep bumps may be wanted in the same release; they can ship as their own
  PR from the backup ref
- **where**: branch state, before the peer lanes
- **stash**: none. the move was not made: the tagged stash, and a patch save outside the repo, were
  both refused by the permission gate. the only act taken is the backup ref
  `beav/fix-keyrack-all-covers-every-org.prior-deps` → `3260f9db`
- **why the move is not clean by hand**: `main` changed `keyrack.reach.machine-wide.acceptance.test.ts`
  (205 lines), which this fix also edits, so the move needs a 3-way reapply; and the pre-route
  uncommitted changes (`package.json`, `pnpm-lock.yaml`, `.husky/*`, `.agent/.actors/*`) differ
  from `main` and must be set aside first
- **verdict**: the director ruled option 1. `git.branch.cutover --from @main` carried the fix alone
  onto `beav/fix-keyrack-all-covers-every-org.v2`; box drift took main's copy; one commit
  `0c39cba4`, PR #923. the three older commits ride their own pr off `….prior-deps`
