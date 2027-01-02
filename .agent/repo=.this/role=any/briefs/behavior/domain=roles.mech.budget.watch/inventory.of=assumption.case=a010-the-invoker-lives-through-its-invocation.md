# a010 — the invoker lives through its invocation

## .claim

the process that watches an invocation (`rhx`, the hook dispatcher) lives until its invocation ends, so the
`time.cpu` total, which needs a live invoker to read and judge, is judged for every invocation.

## .evidence

- the invoker is a short process with no work of its own besides the watch; it dies midway only to
  an outside kill (SIGKILL by a human, the oom killer)
- the os, not the invoker, keeps the kernel limits (`iron.ram.size`, `iron.cpu.rate`, `proc.depth`;
  `a002`), so those keys stay true with or without it. the `iron.disk.*` keys rest on the write
  helper; with it gone, each write fails rather than lands uncounted (`a004`)
- the invocation either ends with its invoker or has its `time.wall` limit kept by the os (`[i007]`, F70)
- a kept process outlives its invocation and its invoker by design (`[i010]`). its limits are all the kernel's, since a keeper takes no disk key (F335),
  so none of them rests on a process of ours

## .strength

medium: an oom kill of the invoker is rare, since the invoker is small and its invocation sits in a node
of its own, but a human's SIGKILL of the wrong pid is plausible

## .blast radius

an invocation whose invoker died is still bounded by its kernel limits and its `time.wall`; past a dead
invoker, its `time.cpu` total goes unjudged until the wall ends it. no strike is written for that
invocation, so it does not count toward a quarantine

## .on break

surfaced: an `rhx` that outlives its watch says at once that the invocation is lost, exit 1. the next start in that worktree ends what is
left in the dead one's node, and records it in the mech ledger with `how: lost`, where `statistics` counts it. where its verdict was
written before the watch died, that start pays its strike too (`[i008]`). no stop tells of a lost one, and no enroll and no boot blocks over it

## .limit

a box where `systemd-oomd` ends a kept process, with no invocation alive: no count of the kernel rises, and its mark is on the node it ended, which goes too. so no
strike is written, and no one is told. the keeper's next invocation starts it fresh

## .review-by

2027-05-30
