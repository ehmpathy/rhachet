# i009 — the third strike quarantines, in its worktree, until a `del`

## .statement

- **starts**: the third strike of a skill on one trigg, in one worktree, inside the window, quarantines that pair there in
  the same act. the window is one hour, or three ticks of the cron where that is longer, from the first of the three to the
  third, whenever each was found (F179)
- **reaches**: that worktree alone. the skill never starts there on that trigg; on any other trigg, and in any other
  worktree, it runs as ever. one set by hand reaches its own worktree too. `--scope grove`, by hand, is the only way to
  every worktree on the box (F120)
- **ends**: only by an explicit `quarantine del --mode apply`, which any actor may run, a clone included. it lifts at
  once and clears the strikes. it goes, too, with the worktree it is in (F349). a `del` acts with no trial and no test case asked. the next invocations are watched as ever. no budget edit, env var, or flag lifts one (F69, F105)

why one worktree: each has its own branch, so its own version of the skill. a defect in one says naught of the next.

## .baseline

- the third cancel of `eco.burn` within the hour in worktree A, each by a direct call, quarantines it there on `call`. the
  next `rhx eco.burn` in A is refused before its first process. in worktree B it runs, and in A `eco.burn` on `cron://PT1H`
  still runs
- a clone in A cuts its cost and runs `quarantine del --skill eco.burn --mode apply`: it is lifted. were it still
  over budget, three more strikes would quarantine it again

## .boundary cases

- strikes spaced past the window: never a quarantine
- a keeper a hook filled, killed at [time 1], [time 2], and [time 3], and first invocation again by a call at [time 4]: three strikes, on the hook, which is
  quarantined there; the call runs
- two strikes in A and one in B: no quarantine in either
- `quarantine set --skill eco.burn`, run in A: refused in A, and still runs in B
- the same with `--scope grove`: refused in A, in B, and in a worktree made later
- an invocation alive when the quarantine lands: it finishes under watch; the next start is refused
- a strike from before a `del`, settled after it: dropped, so a lift is never undone by an old breach
- a marker that cannot be read: counts as quarantined, never as clear
- a marker that cannot be written (a full disk): the lost quarantine is named at each next start, until it lands
- a `del` in A, where the grove is quarantined: lifts naught, exits 2, and names the wider one, with `--scope grove`. where A
  has one of its own too, that one lifts, exit 0, and the wider one is named (F129)
- the same quarantine set twice: one, with its first date and latest reason (F129)
- a budget raised after the quarantine: still refused, until the `del`
- its reminder snoozed: still refused. the stops of that worktree alone are quiet, `PT30M` at most (F300)
- a cron's period edited after it, `PT1H` to `PT3H`: another trigg, so the skill runs there, with strikes of its own. the quarantine on `cron://PT1H` stays, and refuses again should that period be back. no stop tells of it while no trigg has it (F286)
- a worktree that is deleted: its quarantines and strikes are in it, so they go with it, with no init and no recorded lift. one moved keeps them; one made again at that path starts clean; `git clean -fdx` there takes them too (F349)
- a clone that exits: a recorded `del` lifts the quarantines set for it alone, so a new clone starts clean
- a quarantine picked by skill, by trigg, by clone, or by any mix: it refuses the invocations it covers and no other; one left out
  means all
- a hook that is a plain command: quarantined as any hook, by its `shell://` address, and told of each turn till the `del` (F304). so too one that calls an `rhx` skill, wherever its role declares it, `hooks.onBrain` too. a plain command past its own `timeout`, with no budget: no strike

## .break paths

- the count and the quarantine written apart, with a crash between · two writers that each count two, and neither
  quarantines · a count that adds up strikes of two worktrees · a read of the marker cached past a `del` · a lift with no
  record

## .demo

`case=3` · `case=4` · `case=8` · `case=12` [t2], [t4]
