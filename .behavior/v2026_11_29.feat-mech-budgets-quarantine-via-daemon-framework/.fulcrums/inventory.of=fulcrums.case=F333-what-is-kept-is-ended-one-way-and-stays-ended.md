---
rework: clean
revoke: two-way
---
# F333 — what a keeper keeps up is ended one way, and stays ended

- **amended by F335**: no counter stays with a box, so "a counter that is gone" is no cause to end one any more
- **amended by i041**: a quarantine by hand settles each box it may cover, in every worktree it reaches, and prints which ones ended
- **amended by i040**:
  - whether a box is to end is read under its lock, never taken from what a caller saw before. only a `keepers del`, and an init for a gone keeper, end it whatever is read
  - as it waits for the node to go, it kills whatever is in there at each look, so a late starter is ended too
  - a stop starts that settler in the background, so a slow shut costs it no notice
  - a counter that is gone goes the same way, masked and opened again, in place of a kill of its own
  - a run at work in a box that was shut with no breach in it is `interrupted`, never `box-kill`: an event of it spends no try
- **amended by i039**:
  - the mask comes first, then the stop, then one kill, as the probe had it. so naught comes back after a crash, and the second kill is gone. a masked box with a process in it is ended by whoever looks next
  - whoever runs it from inside the box leaves that first, or it would end itself midway
  - a run that opens a shut box writes its own trigg on the line before the `unmask`, since docker may be quicker than the run
  - docker is asked once per init, for all such boxes, 5 s at most, `dockerWait`
- **fork 1**: `keepers del`, and an init for a keeper whose role or worktree is gone, end what is kept. a container with `restart: always` is back a moment later
  - (a) each by a kill, as it was
  - (b) shut, then opened at once: docker brings it back by itself then, probed, `rhx mech.box.anew.probe`
  - (c) shut as a quarantine shuts it, by a mask that stays, and the next run of that keeper opens the box (F189)
  - (d) `docker rm -f` by rhachet itself: it would delete what a person made, a volume with no name among it, and serve docker alone
- **taken**: (c). one operation ends a box, whoever asks
- **fork 2**: when does the mask of a gone keeper go?
  - (a) never: a file is left for each worktree there ever was
  - (b) with its drop-in, at once: docker makes that slice again, with no caps
  - (c) both go once docker has no container that names the box, asked by each init
- **taken**: (c). the init prints the `docker rm -f` for each. docker is there and doesn't answer → both stay
- **the rung**: eliminate, then reuse. `delKeeperKept` is gone; the mask, and who opens it, were there
- **what it costs**: after a `keepers del`, a bare `docker start` of that container is refused till the keeper runs again. the verb says so. and one lookup in docker per box of a gone keeper, at an init
- **amends**: F112, F151
- **confidence**: 93%. the mask itself is probed, `rhx mech.keeper.shut.probe`; the lookup by a container's parent is not
- **where**: blueprint, contracts 14 and 19, codepaths e and f; usecase 13; `case=19` [t6]; the keeper brief
- **verdict**: null
