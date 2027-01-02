# F203 — units are set once the clone is alive, and again as it ends

- **amended by F277**: an enroll adds the entries of a role that its clone is the first here to carry, and none of the tree's
- **amended by F229**: each call to systemd ends within 10 s, and a `mech.yml` that isn't there takes no unit away at an enroll or an exit

- **fork**: `syncMechUnits` reads who is alive. at which moments of an enroll is it called?
  - (a) at the enroll's start and its exit: at the start the clone isn't alive yet, so its own units are left out; an `--async` host runs no code at its exit
  - (b) once `genCloneOndisk` has the clone up, and once more as the clone's `waitForExit` settles, which every mode of enroll has
- **taken**: (b), in the background both times: the brain's boot never waits on it (`[i020]`), and each call to systemd is awaited, never `…Sync`, since that same
  process mirrors the brain's terminal
- **who counts as alive**: any clone that isn't DEAD. a DEAF one, enrolled with no socket, carries its roles as any other does
- **a host that is killed tells no one.** a wake whose entry no one alive carries runs naught. its unit stays till the next init, enroll, or exit
- **amended by F216**: that wake called `syncMechUnits` itself; a wake changes no unit any more
- **the rung**: constrain, of the moments
- **amends**: F192
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%. read in the source: `invokeEnroll.ts:817`, `:968`, `getCloneReachState.ts`
- **where**: blueprint, contract 13, codepaths d and f; `[i012]`
- **verdict**: best-guessed 2026-12-30, from a peer review
