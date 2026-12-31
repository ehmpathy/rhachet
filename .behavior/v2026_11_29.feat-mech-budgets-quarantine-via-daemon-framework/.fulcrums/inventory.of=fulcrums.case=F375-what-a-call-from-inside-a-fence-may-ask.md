---
rework: clean
revoke: two-way
---

# F375: what a call from inside a fence may ask, and what it has

- **the fork:** the outer gate starts whatever command line a fenced process sends it, outside the fence. the blueprint is silent on which program, how long it waits for the message, and which dir the invokee is told of.
- **taken:**
  - only an absolute path by the name `mech.gate` is started. any other message ends that call alone
  - 250 ms at most for the message of whoever connected
  - the invokee's `RHACHET_MECH_DIR` is its invoker's: the one dir it may write in
  - where no gate answers: `unable no-node`, so `rhx` does what it does on a box with no gate
  - a call told to end by a signal keeps its trap's own exit code, though its record says `interrupted`
- **what it isn't:** a wall against a hostile skill. a skill may write a program by that name into its own dir and ask for it. the fence is for a bug, not for an attack: whoever may write a skill may run aught as that person anyway.
- **weighed:** to start the gate's own binary alone would be stricter, but a skill of another worktree has its own version's gate (F320).
- **confidence:** 92%
- **where:** `ask.rs`, `inside.rs`; contract 15; `gate.invokee`
- **verdict:** null
