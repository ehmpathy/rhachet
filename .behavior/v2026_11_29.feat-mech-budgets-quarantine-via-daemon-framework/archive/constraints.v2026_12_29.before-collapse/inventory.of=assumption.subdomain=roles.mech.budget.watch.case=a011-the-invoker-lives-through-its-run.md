# a011 — the invoker lives through its run

## .claim

the process that watches a run (`rhx`, the hook dispatcher) lives until its run ends, so the
`time.cpu` total, which needs a live invoker to read and judge, is judged for every run.

## .evidence

- the invoker is a short process with no work of its own besides the watch; it dies mid-run only to
  an outside kill (SIGKILL by a human, the oom killer)
- the os, not the invoker, keeps the kernel caps (`iron.ram.size`, `iron.cpu.rate`, `proc.depth`;
  `a004`), so those keys stay true with or without it. the `iron.disk.*` keys rest on the write
  helper; with it gone, each write fails rather than lands uncounted (`a013`)
- the run either ends with its invoker or has its `time.wall` cap kept by the os (`[i001]`, F70)
- a kept process outlives its run and its invoker by design; its caps are the kernel's alone, and no invoker is alive
  when it breaches (`[i012]`)

## .strength

medium: an oom kill of the invoker is rare, since the invoker is small and its run sits in a node
of its own, but a human's SIGKILL of the wrong pid is plausible

## .blast radius

a run whose invoker died is still bounded by its kernel caps and its `time.wall`; past a dead
invoker, its `time.cpu` total goes unjudged until the wall ends it. no strike is written for that
run, so it does not count toward a quarantine

## .on break

surfaced: the next start of that skill finds the dead run's node, records it in the run ledger as
`watch lost`, and names the lost verdict on stderr and at the next boot. no enroll and no boot blocks over it

## .review-by

2027-05-30, or once the blueprint picks how the wall cap is kept (F70)
