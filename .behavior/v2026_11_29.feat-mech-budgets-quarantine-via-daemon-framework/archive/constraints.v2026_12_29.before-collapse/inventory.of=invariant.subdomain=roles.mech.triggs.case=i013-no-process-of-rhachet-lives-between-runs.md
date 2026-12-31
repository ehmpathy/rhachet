# i013 — no process of rhachet lives between runs

## .statement

between runs, no process of rhachet lives, save two: the write helper of a live kept process whose keeper declares a
disk key, which starts and ends with it (F87), and the keyrack daemon, which is a kept process of rhachet's own. each wake is one short run that ends when its skill
does. every fact a run needs from the last (strikes, the rate window, the ledgers, which run owns a
slot) persists across runs; none lives only in a process's memory. the mech framework starts no
publisher, dials no upstream, and polls no queue on a sock's behalf; what feeds a sock is the
publisher's to run.

## .baseline

a box with two crons and one sock installed and no clone live has no rhachet process. a tick fires:
one run appears, runs its skill, and is gone.

## .boundary cases

- a kept process: lives past its run, as a part of its keeper's role, never as a part of rhachet (`[i012]`). with
  no disk key, it has no process of rhachet beside it
- a kept process with a disk key: one write helper beside it, asleep until it writes. it waits on no
  clock and no feed, and carries no fact a later run needs. the kept process exits: the helper exits; the helper dies:
  the kept process ends
- the keyrack daemon: started in a box of its own, outside the caller's run (`[i012]`)
- a clone's own process: lives for the clone, not for its socks; its copies end with it (`[i014]`)
- a box reboot: no rhachet process to restart; each trigg wakes as before
- a publisher of rhachet core (a clone lifecycle stream): lives in the clone's own process, which
  lives anyway; never a process of its own between runs

## .break paths

- a rhachet process left alive to wait on a clock or a socket · a write helper that outlives its kept process · a fact a run needs kept only in a
  process's memory, lost when it exits · a trigg the mech framework installs to dial an upstream
  for a sock

## .demo

`case=14` · `case=15`
