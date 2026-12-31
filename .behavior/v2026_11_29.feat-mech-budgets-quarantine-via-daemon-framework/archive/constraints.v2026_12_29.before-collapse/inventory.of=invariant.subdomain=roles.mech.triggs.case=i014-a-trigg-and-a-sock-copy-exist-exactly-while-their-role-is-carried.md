# i014 — a trigg and a sock copy exist exactly while their role is carried

## .statement

a hook, cron, or sock exists exactly while a live actor carries the role that declares it: the
tree's triggs while the repo actor carries the role, a clone's copy of a sock while that clone is
LIVE and its actor carries the role. naught sets or removes a trigg at runtime; quarantine is its
only brake. no event is kept for a copy that does not exist, and a set into one is refused, with the
copies that do exist named.

## .baseline

- `rhx init --roles gitwatch` installs the tree's copy of `github.events` and the cron
  that drains it; `rhx init --roles -gitwatch` removes both
- `crew.idle` is declared by `bhuild/director`. the clone `@:dir1` carries the role; the repo actor
  does not. a set into `@:dir1`'s copy reads `kept`; a set into the tree's copy is refused, exit 2,
  with `@:dir1` named as the copy that exists

## .boundary cases

- a second `rhx init` with no change: a no-op
- a role added: its triggs exist from the next wake on
- a role removed with kept, unrun events in its tree's copy: `[i018]`- a clone that exits: its copies cease to exist; a set into one is refused with the clone named as
  gone; its kept, unrun events follow `[i018]`
- a clone crash: its copy is gone though a trace of its socket may be left; a set into it is refused
  as gone, and the trace is reaped by the next `rhx init`
- a worktree deleted with its triggs installed: reaped by the next `rhx init` anywhere in the repo
- a box with no supported timer (a container, ci): the default init installs hooks and reports
  crons and socks skipped, exit 0, with reason and fix; an explicit ask for crons or socks does the same,
  exit 0 (`a003`, F59)
- a selection that drops a kind (`--mechs -crons`): that kind is not installed (F59)
- a copy quarantined: it exists, and each set is refused, exit 2, with the quarantine and the del
  named; no event is kept (`g003`, F73)
- a keeper: its `keep` comes and goes with its role as any trigg does; its kept process starts only at a call
  (`[i012]`), and one that lives as its role leaves is ended by the `rhx init` that removes the role
- a skill that installs its own timer: refused at the call (`[i012]`)
- one cron address carried by two roles, or by two clones: one os unit per worktree and address serves them all, and it is
  gone once no carrier is left
- a sock entry added: it sees new events only; a sock entry removed: its owed runs drop, each recorded (`[i018]`,
  `[i020]`)

## .break paths

- a trigg left behind by a removed role or a deleted worktree, which fires a skill that is gone ·
  a trigg started by a skill at runtime · an event kept for a copy no actor carries, then never
  run · a set that creates a copy as a side effect · a refusal that names no copy, so the sender
  guesses · a stale socket that blocks a fresh copy · an event kept for a quarantined copy, which no
  run will serve

## .demo

`case=14` · `case=15` [t0]
