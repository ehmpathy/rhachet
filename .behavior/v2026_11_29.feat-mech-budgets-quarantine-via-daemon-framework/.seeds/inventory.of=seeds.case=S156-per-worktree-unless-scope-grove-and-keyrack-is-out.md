# S156 — a quarantine is per worktree unless `--scope grove`, and keyrack is out for now

## .said

2026-12-29, on the guess that a quarantine set by hand reaches every worktree:

> no. by default by hand its per worktree too. only with --scope grove does it apply to the whole grove; default is always
> per tree. isolated

on the guess that the keyrack daemon's strikes count in the worktree whose call started it:

> lets just exclude keyrack for now

on the briefs added along the way:

> and the behavior briefs that we added along the way, do those need condensed or cohered or collapsed? and are their
> structs coherent and consistent too ?

> inventory of requirements seems suspicious

on "a sock is a subscription: the os (for a tree) or the clone's own process (for a clone) keeps the socket":

> why wouldnt the os keep it for clones too? e.g., routes it to the tree sock and then filters based on whether there are
> clones subscribed to it? or clearly 'everyone'? the more we can depend on optimized os behavior, the better

## .settled

- every quarantine verb acts on the worktree it is run in. only `--scope grove` reaches wider. there is no `--tree` flag
- the keyrack daemon stays as it is today: no budget, no box, no strike, no quarantine

## .best guesses, told to the wisher

- a grove is the box, so `--scope grove` reaches every worktree on it (F120)

## .open

none: the collapse of the docs and the one socket per stream were settled in S157

## .landed

- `appendix/settled.docs-pass.md` .3, .11, .19, .21, .24, .26
- F120 (rewritten), F104 and F116 (set aside), `[i009]`, `[i011]`, `a008`, `g003`, `g004`, requirements 36, 38, 40
