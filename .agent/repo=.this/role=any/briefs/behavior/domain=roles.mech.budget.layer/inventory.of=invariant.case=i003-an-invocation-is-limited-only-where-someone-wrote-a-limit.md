# i003 — an invocation is limited only where someone wrote a limit

## .statement

an invocation has a limit only where someone wrote one: in its role's `mech.yml`, or in the repo's opt-in
`.agent/budget.mech.yml`. rhachet ships no default. per key, the first layer that sets it wins: the trigg's own, its
skill's, the role's `budget.per.default`, the repo's `budget.per.default`. **a maximum always limits**: the
lowest of the role's, the repo's, and the repo's for the trigg the invocation is on (F296), whatever the layers say. where no layer sets the key, the maximum is the value, but for a disk key: only a skill's or a trigg's own budget
gives one, since it also says that the skill writes in its own dir alone (F322).

an invocation no limit reaches is never struck, cancelled, or quarantined by itself, and a process it leaves is not ended: not at its
exit, not by a ctrl-c, and not where its invoker is gone (F201). it is measured all the same (`[i013]`), and a quarantine set by hand still stops it.

## .baseline

a skill added today, of a role with no budget at all, in a repo with none: it runs under no limit. its author reads its
cost with `rhx roles mech cost`, and writes a budget from the figures.

## .boundary cases

- a role with no budgets, after an upgrade: naught changes
- the repo's file covers each role of the repo, those with no `mech.yml` too
- a hook that sets only `time.wall`, on a skill that sets `iron.ram.size`: its invocation has both; a call by hand has only the
  skill's
- a value above a maximum: lowered to it, never refused, since a role cannot know each repo (F20, F93)
- a trigg the repo limits, and a skill there with no other budget: that limit binds it on that trigg, so what it leaves there is ended too; called by hand, or
  on another trigg, it has no limit. so too for a hook there that is a plain command (F296, F304)
- a hook that is a plain command, and no budget reaches: its own `timeout` ends its first process, unstruck, as before mechs, and a daemon it had started goes on (F304)
- a skill with no budget, called by an invocation: the sums that invocation is in reach it, and no other does. so one called into another worktree is reached by its invoker's sums, never by that worktree's own (F314)
- a disk maximum of the role or the repo, or a disk limit of a trigg, over a skill with no disk key: it writes where it likes, as before. over one with a key above it: lowered. over none that has the key: a fault, named, since it limits no one (F322)
- a disk key under `per.default`: ignored and named (F322)
- a sum's disk keys reach no invocation by themselves: they bind one that has a disk key of its own, by its own role and repo, whoever invoked it (F321)
- a keeper on a trigg the repo limits: the limit's `time.*` binds that invocation. its box keeps the size its skill, role, and repo give it, since the box is one for every trigg (F305). a guard whose skill is a keeper runs in no box, so each key of that limit binds it
- a mistyped value: ignored and named; the next layer's value binds, and the maximum still limits
- an invocation by path inside another invocation: under its invoker's budget (F74). one from a shell outside any invocation: not watched, the
  declared gap (F75)
- a box with no delegated cgroup: the invocation goes on `unwatched`, with a warn that names the fix (`a001`). a hook's `time.wall`
  still ends it, unstruck (F130)

## .break paths

- a budget hidden in rhachet · an init that writes the repo's file · an invocation no limit reaches, struck · a key with a maximum
  and no value, read as no limit · an absent key, read as a limit of zero · a maximum that takes away a skill's right to write in the repo

## .demo

`case=1` · `case=11` [t3] · `case=12` [t3]
