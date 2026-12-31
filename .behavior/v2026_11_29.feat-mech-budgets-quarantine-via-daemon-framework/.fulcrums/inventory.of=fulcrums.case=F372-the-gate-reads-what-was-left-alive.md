---
rework: clean
revoke: two-way
---

# F372: the gate reads what was left alive, before it ends it

- **the fork:** a process left behind has to be named, with its command and what it listens on, and it can only be read while alive. (a) the settler reads it, so the gate waits on a settler before the kill. (b) the gate reads it, writes it in the invocation's file, and ends it at once.
- **taken:** (b). the file gets `left <brief>` for the record and `proc <pid> <age ms> <whole command> <listens…>` for the settler's text.
- **weighed:** (a) needs a bound on that wait (`settleWait`), and a slow bun start on a busy box would lose the names just when they matter. (b) has no wait at all, so `settleWait` is gone.
- **one reader:** `mech.gate procs <node>` prints the same lines, and typescript calls that in place of a `getAllProcsOfCgroup.ts` of its own.
- **the words of a command** are in the file, which is its person's alone and goes once settled; the record has only the brief.
- **what it costs:** some 200 lines of rust that read `/proc`.
- **confidence:** 95%
- **where:** `gate/native/src/procs.rs`; contracts 18 and 20; codepaths a and c; amends F368's order
- **verdict:** null
