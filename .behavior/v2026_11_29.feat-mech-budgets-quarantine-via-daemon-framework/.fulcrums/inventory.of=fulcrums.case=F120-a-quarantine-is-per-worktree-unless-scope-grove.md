# F120 — a quarantine is per worktree, unless `--scope grove`

## .the fork

a quarantine per worktree is ruled (S155), by hand too (S156). left open: what a grove is, how a lift says which one it
means, and where the marker sits.

## .taken, and why

- **ruled**: each verb, `get`, `set`, and `del`, acts on the worktree it is run in. `--scope grove` is the only way wider.
  three strikes never reach past their own worktree
- **a grove is the box**: `--scope grove` reaches every worktree on it, whatever the repo. for a skill of `repo=.this`,
  that is the worktrees of its own repo, since the skill lives nowhere else
- **a printed `del` names no dir.** it is run where it was printed; pasted in a peer worktree, it lifts naught there
- **a `del` with no scope never lifts a grove-wide quarantine**: it exits 2 and names the `del` that would, with
  `--scope grove`. `del --scope grove` lifts all it names, in every worktree
- **`get` shows what reaches this worktree**, a grove-wide one included; `get --scope grove` lists them all
- **the marker** sits on the box, since a grove spans repos: `~/.rhachet/quarantine/…/trigg=<trigg>/tree=<dir>/clone=all.json`,
  with the dir percent-encoded, or `tree=all` for the grove
- a worktree that is gone: `rhx init` drops its markers, as it reaps its triggs
- **the reads take the same scope**: `cost`, `statistics`, and `ledger` read this worktree, and `--scope grove` the box (F122)

the cost: a defect on many branches earns three strikes in each, so each worktree pays for three capped breaches.

## .rework

clean: one segment in a path, and one flag

## .confidence

per worktree, and the flag: ruled. a grove as the box 85%; the marker's place 80%; the rest 90%

## .where

`[i009]`, `[i006]`, `g003`, `g004`, `case=3`, `case=4`, `case=6`, `case=8`, `case=18`, F111, `appendix/settled.docs-pass.md`
.21
