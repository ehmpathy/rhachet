# i001 — a breach cancels the run

## .statement

a run that passes any key of its budget is cancelled while it runs, with every process it spawned.
the verdict reads the measured value alone: the load of the box never defers, skips, or excuses a
cancel, and never raises a key.

## .baseline

- a skill priced `time.cpu: 'PT1S'` that burns past 1s of cpu at 0.6s of wall ends at ~0.8s, with
  all its children, not at its own exit 40s later
- on a box at load 57 on 12 cores, a `time.wall` breach is cancelled and struck as on an idle box;
  its record shows `cpu share = 0.21 · queued 3.8s` as data for a human

## .boundary cases

- a run exactly at a key's value is under it; only a value over the key breaks it
- a child that left the group (`setsid`, `nohup`, `disown`, `&`) ends with the rest
- a run that breaks a key and exits at once: the breach is still judged; never only at the exit
- a `time.wall` breach while the run sleeps: cancelled like a busy one
- a wall breach that is all queue wait and no work: cancelled and struck
- a watch that is itself starved of cpu: its late verdict still reads the measured value
- a pid reused by an unrelated process after the run's child died: never killed
- a key raised to cure a breach: never by rhachet; a raise is a human's edit with a measured `reason`
- an invoker that dies mid-run (SIGKILL, the oom killer): no run outlives its watch. the run ends
  with its invoker, or the os keeps its `time.wall` cap; a `time.cpu` total needs a live invoker, so
  past a dead one the run is bounded by its wall (`a011`, F70)

## .break paths

- a verdict read only at exit · a child that escapes the cancel · a reused pid killed by mistake ·
  a watch that dies before its run, so the run goes on unwatched · a wall cap kept only in the
  invoker's memory · an excuse branch for load, wait,
  or a low share · a default key raised in a release to quiet strikes

## .demo

`case=2` · `case=5` · `case=10` [t0]
