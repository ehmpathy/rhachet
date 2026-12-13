# F25 — the init feedback gaps: this pr or a followup

## .the fork

the behavior reviews named six places where init or the actor list says too little:

1. a new `.this` lens (a fresh `role=x/` dir) is not ambient, and naught says so
2. `rhx init +x` on a recorded role, and `rhx init -x` on an unrecorded one, exit 0 with no line
3. `rhx init +persona.carl` (a typo) gets the generic "role not found" hint, not the did-you-mean
   enroll gives
4. a root `.gitignore` rule can leave the record untracked, and init says naught
5. a record init creates or changes is never named as a file to commit
6. the `+x` and `-x` reports name a count, never the role

- (a) land all six in this pr
- (b) land them in a followup pr, caught as a dream

## .taken

(a). each is a small, clean addition to output init or `actor list` already prints, and
`rule.forbid.deferrals-short-of-a-dedicated-pr` allows a deferral only for a refactor that warrants
its own pr.

## .rework

clean — each adds output; none changes what init writes.

## .confidence

90%. the line words are a choice a reviewer may tune; each sits in one transformer.

## .where

- `asRepoActorRecordNext` (added · removed · unmoved) · `asRepoActorRecordReportLines` (the lines)
- `getOneGitIgnoreRuleOrNull` · `assertInitAdditionsNotLensTypos` · `getOneRoleSlugNearest`
- `getAllRepoActorLenses` · `asActorListView`
- tests: `init.repo-actor-record` [case1] [t2] [t3], [case11] to [case14]; experience entries 33 to 38

## .verdict

landed in this pr, after the 5.3 peer review ruled a followup a deferral. one premise of the dream
was wrong: init already rewrites a root `.agent/.actors` rule to `.agent/.actors/*`, so the ignore
gap that remains is a rule init does not rewrite (`.agent/`, `*.json`).
