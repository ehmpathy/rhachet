# proof 1 (clone half) and proof 9

## proof 1, the clone half
ran: real haiku; the repo has a project `.claude/agents/ambient.md` (the repo actor's, marker A); the clone has its own `agents/ambient.md` in its config dir (marker B); spawn flags `--setting-sources user --settings <clone settings with "agent":"ambient">`, as `asBrainCliSpawnArgs` spawns a clone. 23 tests, passed.
verdict: the clone boots its own `ambient.md` (marker B), never the repo actor's. a name collision does not reach the wrong corpus.
consequence: no `--agent` flag is needed in the clone spawn, and no change to clones. the guard the vision proposed for a wrong corpus is not owed.

## proof 9: the no-render case in a repo that is not rhachet
verdict: settled by proof 3 plus the committed guard. proof 3 measured that a key that points at an absent file starts quiet (exit 0, a normal answer), so no upgraded repo meets a crash. the vision's cut is that the key lands only beside its render, in the same op, so the case cannot arise from `rhx upgrade`.
the product test owns the rest: after the build, an `rhx upgrade` in a fixture repo that has a package role and no render must write no key, and must print the no-render notice that points to `rhx init`. that test is in phase 1.
