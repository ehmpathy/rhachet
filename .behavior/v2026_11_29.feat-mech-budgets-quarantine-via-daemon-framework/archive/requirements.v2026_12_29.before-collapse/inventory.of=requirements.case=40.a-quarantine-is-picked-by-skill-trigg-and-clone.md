# requirement: a quarantine reaches one worktree, and is picked by skill, trigg, and clone

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- **a quarantine reaches the one worktree it was set in**, by strikes or by hand. only `--scope grove`, by hand, reaches
  every worktree on the box
- `rhx roles mech quarantine set|get|del` takes `--skill`, `--trigg`, and `--clone @:<clone>`, in any combination. one left
  out means all of them. `--trigg` takes an address (`hook://brain.onStop`, `cron://PT1H`, `sock://github.events`), or
  `call` for a direct call
- so a quarantine may cover a skill whatever runs it, every skill on one trigg, one skill on one trigg, or any of
  those for one clone alone
- **three strikes set it**: one skill on one trigg, for each clone in that worktree. strikes count per worktree too, so a
  peer worktree, whose branch has its own version of the skill, is untouched. the window is one hour, or three ticks of the
  cron where that is longer; no key sets it
- **or a hand sets it.** `set` needs `--skill` or `--trigg`, and takes `--reason '<why>'`. any actor may `set` or `del`.
  both plan by default, and act only with `--mode apply`
- `del --skill x` lifts all of x in this worktree. a `del` inside a wider quarantine lifts naught, exits 2, and names the
  wider one, with the `--scope grove` that lifts it
- the marker is a file at
  `~/.rhachet/quarantine/repo=<repo>/role=<role>/skill=<skill>/trigg=<trigg>/tree=<dir>/clone=<clone>.json`. what is left
  out is written `all`: `clone=all.json` covers every clone, and every copy of a sock. the trigg's uri and the tree's dir are
  percent-encoded in the path (`trigg=cron%3A%2F%2FPT1H`). a clone's exit runs a recorded `del` of its own quarantines, and
  `rhx init` drops those of a worktree that is gone

## .clamp

owed.

## .proof

owed. acceptance tests: each combination refuses the runs it covers and no other; a `del` lifts each quarantine inside
what it names; three strikes in one worktree, or a `set` there, leave the same skill free in a peer worktree; a `set` with
`--scope grove` refuses it in both.

## .source

the wisher, 2026-12-29 (seed S143; fulcrum F111), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`; amended by the wisher, 2026-12-29 (seeds S155,
S156; fulcrum F120): a quarantine reaches one worktree, by strikes or by hand, unless `--scope grove`.
