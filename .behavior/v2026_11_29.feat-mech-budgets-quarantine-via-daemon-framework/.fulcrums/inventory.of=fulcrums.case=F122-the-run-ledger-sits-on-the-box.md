# F122 — the run ledger sits on the box

## .the fork

`statistics` and `ledger` read this worktree, and `--scope grove` widens them to the box (S157). the run ledger was one per
repo clone, at its git common dir, so no one place had the whole box. where does it sit?

- **(a)** one per box, at `~/.rhachet/ledger/`
- **(b)** still one per repo clone, and `--scope grove` finds each of them

## .taken, and why

**(a).**

- (b) needs a list of every repo on the box, and rhachet keeps no such list
- the quarantine markers already sit at `~/.rhachet/quarantine/` (F120), so a strike and its marker are found the same way
- one ledger has one disk cap. each record names its `tree`, so a read for one worktree is a filter
- one assumption goes: `a008`, that git gives every worktree one shared dir

`rhx roles mech cost` reads the same way: this worktree by default. a fresh worktree has no figures yet, so it says so, and
names `--scope grove`.

the cost: a busy worktree can push a quiet one's old records out of the shared cap. never a strike inside its window, a live
quarantine, or a kept event (`[i014]`).

## .rework

clean: a path, and one filter

## .confidence

the default and the flag: ruled. the place: 80%. `cost` as the others: 85%

## .where

`[i013]`, `[i014]`, `g004`, `g005`, `case=1`, `case=13`, F84, F120, `appendix/settled.docs-pass.md` .28
