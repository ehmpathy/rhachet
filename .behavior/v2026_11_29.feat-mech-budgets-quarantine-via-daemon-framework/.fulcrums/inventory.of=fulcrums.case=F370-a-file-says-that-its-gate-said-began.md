---
rework: clean
revoke: two-way
---

# F370: an invocation's file says that its gate said `began`

- **the fork:** a hook's shell is in its node before `began` is said. a gate killed between the two leaves a file with a node, and the dispatcher, who heard no `began`, runs that hook with no gate. the next gate met that file, took it for a lost invocation, and would have ended the hook mid-run. found by a test that killed a gate at that moment
- **taken:** the gate adds a `began` line to the file, right after the word. a peer that meets a dead gate's file with no such line ends no process and writes no record: it takes the file away, and the node where that is empty
- **weighed:** to say `began` before the shell is in its node. then a node that the kernel won't take it into could no longer be `unable`, and that hook would be `lost` rather than run as on a box with no gate
- **what it costs:** one append per invocation. a gate killed in that instant leaves an empty node behind, once its hook is over, till that worktree's nodes are taken away
- **confidence:** 95%. not higher, since the moment is some microseconds long, and the test of it writes the file by hand
- **where:** contract 20; `life.rs`, `start.rs`; `gate.join.integration.test.ts` case 1, t4
- **verdict:** null
