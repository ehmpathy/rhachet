# i011 — no rhachet process lives just to wait for a trigg

## .statement

the wait is the os's. the os wakes each cron tick and each event of each sock, for a clone too; the brain-cli fires each hook. a wake
is one short invocation, which ends when its skill does. so every fact an invocation needs from the last (strikes, the event rate, the
ledgers, who owns a slot) is on disk, never only in a process.

## .baseline

a box with two crons and one sock installed, and no clone live, has no rhachet process that waits for them. a tick fires:
one invocation appears, runs its skill, and is gone.

## .boundary cases

- an event that finds its skill or its role full: no process waits for room. the invocation that ends there has its sock woken (F301)
- a keeper with a disk key: the key is ignored, so no write helper of ours stays beside its kept process (F335)
- the keyrack daemon: it answers for keys, and waits for no trigg. it is out of this work, and stays as it is today
- a kept process: its keeper's, never rhachet's (`[i010]`)
- what feeds a sock is its publisher's to run: rhachet dials no upstream and polls no queue

## .break paths

- a rhachet process left to wait on a clock or a socket · a fact kept only in memory, lost at exit

## .demo

`case=14` · `case=15`
