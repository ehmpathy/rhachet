---
rework: clean
revoke: two-way
---

# F374: a hook's rule puts its own fence on, by one word more

- **the fork:** a `join` gate is outside the rule it watches, and only a process can put a fence on itself. (a) disk keys are `unkept` on each hook. (b) the rule's subshell runs its command through the gate's own binary, which puts the fence on first.
- **taken:** (b). where the invocation has a disk key, the gate writes `fence <path>` to the pipe in place of `go`, and the subshell does `exec mech.gate fence --by <path> -- <command…>`. that one hands the counter to the gate over the socket the invocation has anyway.
- **weighed:** (a) leaves the disk of every hook uncapped, and hooks are what filled this box in the first place.
- **what it costs:** the dispatcher (phase 5) has one more word to know, and such a hook has one more `exec`, some 1 ms.
- **confidence:** 94%
- **where:** `ask.rs`, `first.rs`; contracts 8 and 15; the joined cases of `gate.invokee`
- **verdict:** null
