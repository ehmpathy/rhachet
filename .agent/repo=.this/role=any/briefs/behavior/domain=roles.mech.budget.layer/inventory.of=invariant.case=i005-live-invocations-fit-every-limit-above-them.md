# i005 — live invocations fit every limit above them

## .statement

at every instant, live invocations fit each limit above them:

| level | the limit | counts |
|---|---|---|
| a trigg | one invocation at a time, for a cron, and for each recipient of a sock | its own invocations |
| a skill on a trigg | the skill's `proc.width` | its live invocations on that trigg, whoever the invoker. calls are one trigg; each hook event, cron, and sock is another (F302) |
| a role | its `budget.sum` | every live invocation of its skills that no other invocation invoked, on every trigg, with all that invocation invokes, of any role; and what its keepers keep up |
| a repo | its `budget.sum` | the same, over every role |

each invocation counts as one root task, whatever lives under it: in a sum, an invocation that an invocation calls is part of its invoker's (F308). what a start past a limit meets:

| what starts | past a trigg's or a skill's limit | past a `budget.sum` |
|---|---|---|
| a call | refused before its first process | the same |
| a hook | waits its turn, 2 s at most; then refused before its first process (F157) | the same |
| a cron's tick | skipped, and recorded; the next tick comes anyway | the same |
| a sock's event | stays `kept`. past its trigg's limit, the live invocation's successor serves it, oldest first; past its skill's, it is asked again as an invocation there ends, with no process alive for it meanwhile (F301) | the same, as any invocation under that sum ends |

a sum past `iron.ram.size` ends one invocation of the role, and at times a second; a sum past a rate is slowed. which of these strike: `[i008]`.

## .baseline

- `git.crew.poll` at `proc.width: 'TASK 4'`: the fifth invoker is refused; the four finish. a skill that
  calls it and a human count alike. a cron's tick of it, with those four alive, starts
- `git.repo.bundle` on `cron://PT1H`, whose invocation takes 75m: the tick at 60m is skipped; the next invocation starts at the first
  tick after the last ends, at 120m, never at 75m (F177)
- eight live invocations pass the role's `iron.ram.size: 'GiB 4'` as a ninth grows: the largest ends
- as the kernel takes back the largest one's ram, another of the eight asks for more: that one may end too, told that it was not at
  fault, and unstruck. one that asks for none in that moment goes on (F475)

## .boundary cases

- five invokers at one instant: exactly four admitted
- the same skill with other params: one skill, one count
- an event for the tree and an event for a clone, on one trigg: each recipient runs one at a time, so both may run at once
- a cron or a sock's trigg that was taken away and is back, or had its period edited, while its last invocation is alive: still one invocation at a time (F278, F282)
- a wake killed by the oom killer or by hand, its invocation alive yet: no second invocation beside it. the event stays `kept`, and the tick is skipped (F292)
- two triggs on one sock that match one event: both may run, within the skill's `proc.width` on that sock
- a skill of width 2 on calls, a cron, and a sock: up to five alive, two calls, one tick, two events. its role's sum says how many that may be in all
- a skill of width 1, called while its hook runs: both run. a skill that can't bear that takes a lock of its own (F302)
- a call from inside another skill: a call, whatever trigg its invoker is on
- an invocation whose watch died: its slot frees once its pid is gone
- a box asleep across several ticks: one invocation at wake (F67)
- an invocation by path inside another invocation: counts under its invoker (F13, F74)
- a skill of another role called by an invocation: its width counts for its own skill; in the sums it is part of its invoker's task, so its ram and cpu count toward the
  invoker's role, and its own role's sum has no part in it (F134, F308)
- a skill of another role called from inside a keeper's box: part of the keeper's role in each count. called by the keeper's own invocation, it is part of that task; called by what the keeper keeps up, it is a root task of the keeper's role (F312)
- a skill called into another worktree, as by `cd` in an invocation: its own worktree's budget and width bind it; in the sums it is part of its invoker's task, in the invoker's worktree, and no limit there changes for it. called by what an invocation that is over left alive, it is a root task of its own worktree (F314)
- seven hooks fill a repo's sum of seven, and each calls a skill: all seven of those run, since each is part of a task that is counted already (F308)
- a skill that calls itself: bound by its own `proc.width`, and by the sums' ram and cpu, never by a sum's width (F308)
- a keeper called by a skill of another role, or from another worktree: its box is in the sums of its own role and worktree, and each limit there binds it from its first process on, though no other invocation of that role ever began (F314)
- a limit on a sum, written as a long invocation is alive: it binds from the next start below that sum on, an invokee of that very invocation too (F314)
- an invocation that ends: its share of a sum clears at once, save `iron.disk.size`, since its bytes stay
- a disk key in a `budget.sum`: it is the total of the skills that have a disk key of their own, each by its own dir, whoever invoked them. a skill with none is in no disk sum, and is bound by none (F321)
- a disk sum that is full: each invocation in it that writes is ended there, unstruck, the tenth as the first, till a dir is cleared. an invocation that only reads, prints, or removes goes on: what it prints is its invoker's, in a file too (F321, F323)
- a skill that gains a disk key: the bytes already in its dir are in its sums from its first write on (F321)
- bytes that a person, or an invocation with no disk key, puts in such a dir: counted from the next scan on, so a dir may be past its limit by that much till then (F321)
- no `budget.sum` written: no sum is limited
- a limit written, or lowered, with invocations alive past it: from the next start on, none more is let in till they fit a `proc.width` (F195), and a `budget.sum` for
  ram ends invocations of that role till the rest fit (F196). none is struck
- a `proc.width` lowered from 8 to 4 with two of the eight alive, whichever two: two more start, and the next is refused, two starts at one instant too (F223)
- a limit lowered as a hook or an event waits for room: it starts under the limit as it is then. a trigg retired as its event waits, and a new one beside it: one invocation, never two (F284)
- an invocation on its way out, after a ctrl-c: no part of its skill's `proc.width` any more, and still a part of each sum (F200)
- a repo where one role has a keeper and another has none: one sum for both, never one each (F169). a repo's first keeper is the
  one seam: invocations alive as it lands end under the sum they began in

## .break paths

- two starts that each see room and both start · an invocation that waits for a place its own invoker has · a slot that outlives its invocation · a count per trigg or per invoker, not per
  skill and trigg · calls that keep an event from its invocation · an invocation that ends and wakes no one, with an event that waits for its place · a kept process whose share escapes its role · an event kept and never run, since no wake came · a start in one worktree that lifts or lowers a limit of another

## .demo

`case=10` [t1] · `case=11` · `case=14` [t0], [t1] · `case=15` [t1]
