---
rework: clean
revoke: two-way
---
# F319 — a byte counts for the dir it lands in, whoever wrote it

- **superseded by F321**: a counter goes on a run with a disk key of its own alone, since it passes to whatever outlives that run
- **fork**: a skill of role A calls a skill of role B, which writes into B's dir. whose `iron.disk.size` sum counts those bytes?
  - (a) A's, as ram and cpu are (F134)
  - (b) B's: the role and the worktree whose dir it is
- **taken**: (b). ram and cpu are gone as their process is, so whoever started it pays. bytes stay
  - three dirs above each file, so three counts: the skill's, its role's `.agent/.cache/repo=<repo>/role=<role>/`, and its repo's `.agent/.cache/`. a scan reads that same dir
  - the cap sits beside its count, written by each start of a skill of that dir
  - a run is counted where a disk key reaches it, its own or its own role's or repo's sum. it is fenced by its own key alone
  - a record's two disk figures are of the run's own role and repo, in its own worktree
- **one counter for a run and all it calls.** the kernel gives a process that is counted no second counter, `EBUSY`, nor any child of it: probed, `rhx mech.fence.call.probe`. so the caller's counter reads which file a write goes to, 1.8 us, and so which counts it is for. a write it refuses for a callee is that callee's breach: a `spent` line in its run's file, and a signal to its gate, as an init does with a wall (F258)
- **why not (a)**: B says `'GiB 5'`, and a skill of A that calls B's bundler in a loop fills B's dirs past it, with no one to refuse it. to name that as a cost would leave the key untrue for every role that others call
- **what it costs**: the caller's counter works for its callees, so a write waits 1.8 us more
- **the rung**: reuse, of the counter there is, of the signal of F258, and of how a cap is written beside its node (F196)
- **amends**: F81, F134, F310, F314
- **confidence**: 90%. the second counter is probed; the shared count is not yet, and is the first task of the disk part
- **where**: blueprint, contracts 9, 15, 20, "what a report costs", codepath a; `[i005]`
- **verdict**: best-guessed 2026-12-30, from a peer review
