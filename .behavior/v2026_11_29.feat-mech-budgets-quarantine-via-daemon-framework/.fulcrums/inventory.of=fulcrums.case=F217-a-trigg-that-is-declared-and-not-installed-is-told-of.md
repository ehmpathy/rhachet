# F217 — a trigg that is declared and not installed is told of

- **amended by F285**: where the init would take an entry away too, both ways out are named
- **amended by F276**: a cron or a sock whose filter was edited is told of, as one that isn't installed is
- **amended by F272**: a cron or a sock whose call was edited is installed still, so no word of it; a hook's edited call is told of
- **amended by F255**: told at the next stop of the same turn too, once, and the fault that came before it names the init itself
- **amended by F250**: hooks are never left out; crons and socks alone can be
- **amended by F225**: a kind left out comes back only by an init that names it, never by a bare one
- **amended by F229**: it is told only where an init can cure it, so never of a cron or a sock on a box that can't wake one; and a unit counts as installed only with its link too

- **fork**: a cron with a typo is skipped at init, and told of. its author fixes the line, the next stop reads the file again and goes silent, and the cron was never installed. what closes that?
  - (a) the stop that reads a changed file installs too: then a checkout of any branch installs its crons, with no init asked for
  - (b) the stop compares what is declared with what is installed, and says "run `rhx init`" till the two match
- **taken**: (b). one more notice, read from its source, as each is (F181)
- **it covers**: a cron, a sock, or a `triggs` hook that is declared and not installed, whatever the cause: a fix after an init, a line added since, a unit someone took away. and a unit whose `PATH`
  leads to no `node` any more, as after an upgrade of node, since its next run would fail
- **who is told**: each clone that carries the entry, at the stop alone. at a boot the clone's own units may still be on their way (F203), and a stop that finds a sync at work says naught this time
- **a kind left out on purpose is told of never.** `rhx init --mechs -crons` writes down that it left crons out, in one small file, and an enroll and a clone's exit read it too: else the next
  enroll would install what the init was told not to. an init that names crons, or a bare one, takes them off it
- **the read**: the names in one dir, and one line of each unit of this worktree. no call to systemd
- **the rung**: reuse, of the notices
- **amends**: F59, F181, F188
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 13 and 16, codepaths b and f; `[i012]`, `[i020]`; usecases 9, 15
- **verdict**: best-guessed 2026-12-30, from a peer review
