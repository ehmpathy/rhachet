---
rework: clean
revoke: two-way
---
# F314 — a skill called into another worktree is part of its caller's task

- **amended by F321**: a disk sum is of dirs, and no node has it: a callee with a disk key of its own is in its own role's and repo's, and one with none is in no disk sum
- **amended by F320**: from inside a disk fence the child sends one message, the command line of its own gate, and the outer gate reads no flag of it
- **fork**: a run of worktree X does `cd "$dir" && npx rhx …`, with `$dir` in worktree Y. its gate has `--tree Y`, and by F312 its node sits below its caller's, in X's sums. whose sums is it in, and where does its gate read the figures of those sums?
  - (a) Y's: a root task of its own there, with its gate moved out of its caller's box, so that a kill in X still ends it
  - (b) X's: part of its caller's task, as a skill of another role is (F308)
- **taken**: (b)
  - its own budget, width, strikes, quarantine, and marker are Y's, by `--tree`; its node, and so its ram and cpu, are in X's sums; it takes no place in any sum
  - **every fact on a sum is asked of the node the run is in, and of nobody's caller.** once the gate knows where the run goes, a keeper's box included, that path names a worktree and a role. from that worktree's flat file come the caps it compares (F196), whether a sum reaches the run (F201), what the sum allows (F206), and the file its message names. for nearly every run that is its own flat file, read already
  - so it is one rule for a root task, a callee, a keeper that a skill of another role called, and a skill of another worktree
  - another worktree's file is read as it stands. it isn't there → no cap is written, and no sum reaches the run, as with no flat file anywhere
  - `caller.c` gives the worktree too. a run's id is its own on the whole box, so its file is found in whichever `<tree8>/runs/` has it
  - the record has `sums.tree`: whose sums its figures are. a report counts a run for its `tree`, and the figures of its sums for `sums.tree`
  - a callee's gate may be older than its caller's, so a run's file and a flat file only ever gain a field, a column, or a line, and a reader passes over what it doesn't know
  - called by what an X run that is over left alive, or by what a keeper keeps up in X: there is no task for it to be part of, so it is a root task of Y, in its own role's sum there, and its gate moves out of X's box
- **why not (a)**
  - a `cd` would be a way out of the sums a storm began in. the sums are what bounds a storm
  - in (a) one kill no longer ends both by itself: each such callee's end rests on a gate that watches from outside. in (b) the kernel does it, as for each other callee
  - (b) is the rule a callee of another role has already, so there is one rule, not two
- **why by the node, and not by who called**: "a root task reads its flat file, a callee reads its caller" is a rule for each kind of run, and a keeper fits neither: it is a callee, in the sums of its own role. a cap written after a root began was unknown to all it called
- **what it costs**: the ram and cpu of work done in Y by a run of X aren't in Y's sums, as those of role B called by role A aren't in B's (F134). and such a run reads one more small file
- **the tests**: a suite under `rhx git.repo.test` has a run as its ancestor, so each `rhx` it calls would be a callee. a call that stands for a person's is started outside every run, by `invokeRhachetCliBinaryAsRoot`, so a suite reads the same by hand, in ci, and there. (a) would have hidden this for temp repos alone
- **the rung**: eliminate. one question in place of one per kind of run
- **amends**: F134, F136, F161, F196, F201, F206, F308, F310, F312
- **confidence**: 92%. a worktree whose people want such calls in their own sums would ask for (a)
- **where**: blueprint, contracts 8, 9, 14, 15, 20, "the tree of nodes", "what a report costs", codepath a; `[i003]`, `[i005]`, `[g005]`
- **verdict**: best-guessed 2026-12-30, from three peer reviews
