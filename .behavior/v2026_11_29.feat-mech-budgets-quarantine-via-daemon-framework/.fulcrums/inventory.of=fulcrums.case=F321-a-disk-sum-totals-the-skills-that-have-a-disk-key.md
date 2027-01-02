---
rework: clean
revoke: two-way
---
# F321 — a disk sum is the total of the skills that have a disk key

- **amended by F322**: a disk key of its own is one in a skill's or an entry's own budget. a default gives none
- **amended by F323**: a write to a file the run was handed open counts for no one
- **amended by F324**: a keeper's box has its cap beside the count, as a sum has
- **amended 2026-12-30, by a peer review**: the compile writes one `disk` line per dir in a sum, and the count has a hash of that list, so a skill that joins one is scanned first. a record has its disk figures apart from those of its node, since they may be of two roles
- **amended 2026-12-30, by the next one**: that hash is written by a scan alone, as it lands, so a start that never writes can't make the count forget that a scan is due. and a sum that caps no skill is a fault only where no line has a disk key, one kept for an `unread` role among them (F230)

- **fork**: which runs does an `iron.disk` key in a `budget.sum` bind?
  - (a) every run of that role or repo: each is given a write counter (F319)
  - (b) every run, but asked once, as it starts, and refused where the sum is full
  - (c) those that have a disk key of their own
- **taken**: (c)
  - a run with a disk key of its own, a size or a rate, has a fence, a counter, and a socket for its callees. a run without one has none of the three
  - each write of a fenced run lands in its own dir, a callee's too (F86), so it is for three counts, always the same: its skill's, its role's, its repo's
  - a role's count is the total of the dirs of its skills that have a disk key, on any trigg
  - a run's own cap is its gate's alone. a sum's cap is beside that sum's count
  - past its own cap: a strike. past a sum: `role-spent` or `repo-spent`, unstruck (`[i008]`)
  - a disk sum with no such skill under it is a fault, `ignored`. `mech cost` says which skills are in one, and which aren't
- **why not (a)**: the kernel passes a counter to every child for good, and each counted write fails once the counter's process is gone (`a004`). so a keeper, a clone, or the keyrack daemon that such a run began would break as the run ends. a fence refuses each of the three at once, with a reason; a counter alone lets them begin
- **why not (b)**: bytes stay after a run, so a full sum stays full till someone clears it. each skill of that role would be refused meanwhile, the one that clears files among them, and each guard would deny. that is a deadlock
- **what it costs**
  - a skill with no disk key may fill the disk past its role's sum. to cap it takes a key of its own, which fences it
  - a rate fences as a size does, so a skill that edits the repo can have neither
- **the rung**: eliminate. gone with it: one counter for a run and all it calls, the lookup of a dir at each write, the `spent` line, its signal, and the watch on moves from outside
- **supersedes**: F319 · **amends**: F81, F82, F134, F206, F310, F314
- **confidence**: 91%. it is what the vision says: "only a mech that declares a disk key pays"
- **where**: blueprint, contracts 8, 9, 14, 15, 20, "what a report costs", codepath a; `[i003]`, `[i005]`, `g001`
- **verdict**: null
