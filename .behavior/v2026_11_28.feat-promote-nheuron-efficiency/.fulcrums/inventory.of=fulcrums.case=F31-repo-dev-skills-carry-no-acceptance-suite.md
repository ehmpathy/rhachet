# F31 — this repo's own dev skills carry no acceptance suite

## .the fork
- **suite**: `bash.parse.check`, `hooks.dispatch.draft.check`, `settings.reload.probe` each get an acceptance test and a snapshot
- **none**: they stay dev tools of this repo, proven by their use on this route

## .taken
none. the three live under `.agent/repo=.this/role=any/skills/`: tools for a crew that edits this repo, never shipped in the package and never called by a consumer. `rule.require.test-coverage-by-grain` grades a contract a consumer leans on. each was proven where it ran: `bash.parse.check` parse-checked every dispatcher save on this route; `hooks.dispatch.draft.check` compared each draft against the live dispatcher; `settings.reload.probe` produced the F11 probe table, read on two live clones. `settings.reload.probe` also needs a live brain clone, which no hermetic suite can enroll.

## .rework
clean: one acceptance file per skill.

## .confidence
70%. a reviewer may grade every `rhx` verb as a contract.

## .where
`.agent/repo=.this/role=any/skills/`

## .verdict
open.
