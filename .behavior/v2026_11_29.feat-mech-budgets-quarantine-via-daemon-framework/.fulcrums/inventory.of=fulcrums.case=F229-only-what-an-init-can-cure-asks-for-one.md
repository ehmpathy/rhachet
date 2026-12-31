# F229 — only what an init can cure asks for one, and no call to systemd waits for good

- **amended by F269**: an init is no proof either while git is midway through a rebase, a merge, a cherry-pick, a revert, or a bisect
- **amended by F266**: one entry that isn't in a file that is there reads the same too
- **amended by F261**: a role of this repo's own whose whole dir isn't there reads the same as one with no `mech.yml`
- **amended by F243**: an absent `mech.yml` takes the role's hooks away too, at an init
- **fork**: F217 tells of each cron and sock that is declared and not installed. on a box with no user manager, none ever is, so each stop would ask for an init that can't help, for good
  - (a) tell of it there too: a loop with no end
  - (b) leave out what this box can't wake; the notice that says the box can't is told already, with its own fix
- **taken**: (b). off linux the stop has no word of crons and socks; init says once that they need ubuntu
- **what counts as installed**: the unit's file, and its link under `*.wants/`. a sync cut short between the two leaves the first alone, and then no one would know
- **one deadline**, 10 s, on each call to systemd, in the one function that makes them. an init whose systemd hangs ends, exit 0, names what isn't done, and lets the repo's lock go
- **a `mech.yml` that isn't there** is proof that its entries are gone to an init alone. to an enroll or an exit it reads as one that can't be read, since a rebase may pause on a commit without it, and those two
  happen by themselves
- **the rung**: constrain
- **amends**: F203, F216, F217
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 13, 16, and 18, codepath f; `[i020]`; usecases 9, 14, 15
- **verdict**: best-guessed 2026-12-30, from a peer review
