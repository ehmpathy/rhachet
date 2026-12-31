# i004 — a quarantine spans every worktree of one clone

## .statement

a quarantine set from one worktree is in force in every worktree of the same repo clone, and in
none of another clone. a lift from any one worktree lifts it in all.

## .baseline

`eco.burn` quarantined from worktree A is refused in worktree B; a lift from B lifts it in A.

## .boundary cases

- a worktree made after the quarantine: quarantined from its first run
- a separate clone of the repo: not quarantined
- a skill of the same name in another role: not quarantined; a quarantine names the skill's repo, role, and skill, and
  the trigg. the marker is one file under `<git common dir>/rhachet/quarantine/`, which every worktree reads, as
  `repo=ehmpathy/role=prioritizer/skill=eco.burn/trigg=call/clone=all.json`
- the trigg's address in a marker's path is percent-encoded: `trigg=cron%3A%2F%2FPT1H`
- a part left out of a quarantine is written `all` in the path: a quarantine of a skill on every trigg is `trigg=all`
- `clone=all` covers every copy of a sock, the clone's own among them
- an actor clone's own copy of a sock: its strikes and its quarantine are its own, in `clone=<clone>.json` (`[i007]`)
- a clone that exits: its copies cease, and the exit runs a recorded `del` of their quarantines; only a `del` lifts one

## .break paths

- a quarantine keyed to a worktree path · a read of the quarantine cached past a lift or a new
  quarantine

## .demo

`case=4` · `case=8`
