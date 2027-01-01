# i007 — a breach cancels the invocation

## .statement

an invocation that passes a key of its budget is cancelled while it runs, with every process it spawned. a rate is the one key
that slows an invocation instead (`[i008]`). the verdict reads the measured value alone: a busy box never defers, skips, or
excuses a cancel, and rhachet never raises a key.

## .baseline

- a skill priced `time.cpu: 'PT1S'` that burns past 1s of cpu at 0.6s of wall ends at ~0.8s, with all its children, not
  at its own exit 40s later
- on a box at load 57 on 12 cores, a `time.wall` breach is cancelled and struck as on an idle box; its record shows the
  cpu share and the queue wait, as data for a human

## .boundary cases

- an invocation exactly at a key's value is under it
- a child that left the group (`setsid`, `nohup`, `disown`, `&`) ends with the rest
- an invocation that breaks a key and exits at once: the breach is still judged
- a wall breach that is all sleep, or all queue wait: cancelled and struck
- a pid reused by an unrelated process after the invocation's child died: never killed
- an invoker that dies midway: no invocation outlives its watch. the invocation ends with its invoker, or the os keeps its wall limit
  (`a010`, F70)

## .break paths

- a verdict read only at exit · a child that escapes the cancel · a reused pid killed by mistake · a wall limit kept only in
  the invoker's memory · an excuse branch for load or wait

## .demo

`case=2` · `case=5` · `case=10` [t0]
