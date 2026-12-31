# F9 — wait when someone watches live; detach when no one does

**the fork:**

- (a) always wait, as the wish words it ("the unlock waits for the human to approve the code on
  any device, then completes")
- (b) always print-and-detach: print the code, leave the `aws` poller alive, exit 2
- (c) branch on whether stdout is a tty: wait on a tty; on a non-tty, print-and-detach, record the
  in-flight login, and let a re-run reuse it (same code) or find the session valid

**taken:** (c).

**why (a) fails its own critipath:** a clone runs `rhx keyrack unlock` through its Bash tool, whose
output returns only when the command exits. a foreground wait holds the code until after the wait —
the robot cannot relay what it cannot see. the same holds for `$(rhx keyrack unlock … 2>&1)` in
`git.repo.test.sh:1055` (case=8). in both, (a) turns the wish's own case into a silent dead code.
a background run might expose output mid-run, but that is undocumented harness behavior — not a
floor to build on.

**why not (b):** a human at a terminal can watch and wait; to exit on them and demand a re-run is
friction with no benefit. the tty is the exact question that matters here — is there a live reader
of this stream — so it is a direct check, not a proxy for "human" (#499's caution is about the
proxy, not this).

**what (c) adds:** an in-flight login record (url, code, poller pid, start time) per sso session,
so that a re-run while the poller lives re-prints the same code instead of a second one. claimed
by an exclusive create before the spawn, the record also gives concurrent racers (inventory c1)
one code to share. the poller writes to a log file beside the record, never a pipe, so keyrack's
exit cannot kill it by SIGPIPE.

**where it does not apply:** the guided `set` wizard always waits — its own stdin prompts prove a
human is present (dimensions, declared constraints).

**rework:** dirty — the in-flight record is a new on-disk artifact with a lifecycle (stale pid,
expired code), and the detached child outlives the keyrack process.

**confidence 60%, and why low:** it departs from the wish's literal wait for every non-tty caller;
the detach needs a lifecycle that can leak a poller or a stale record; and it widens scope past what
was asked. but without it the primary critipath (a clone on a grove) does not complete at all.
**this one is the wisher's call** — raised at the top of the yield's questions.

**where:** the shared op (branch on `process.stdout.isTTY`), a new in-flight record beside the
keyrack daemon state, the vault adapter's unlock (reuse before start).
