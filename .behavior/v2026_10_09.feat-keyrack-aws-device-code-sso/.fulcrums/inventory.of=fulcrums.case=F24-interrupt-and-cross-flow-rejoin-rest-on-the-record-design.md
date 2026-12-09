# F24 — a ctrl-c mid-wait, and a live reader that meets a robot's poller, rest on the record design with no case of their own

**the fork:** (a) add a SIGINT case and a live-reader-meets-peer-poller case · (b) rest them on the record design the op cases already prove.

**taken:** (b).

**why:**
- no shipped harm is nameable: a ctrl-c ends keyrack and leaves the detached poller and its record, which is the very state a robot's detach leaves, and a re-run of that state is proven (op case4 t2, blackbox case20, case26)
- the join path reads the record and the pid alone; it never asks who left them, so a tty re-run takes the same join branch a robot re-run takes (`genAwsSsoLoginWatched`)
- the commander's direction for this round: repair only where a shipped harm can be named

**rework:** clean — either case can be added later with no change to the op.

**confidence 75%:** a reviewer may hold that a SIGINT must be sent to prove it.

**where:** `invokeAwsSsoLogin/genAwsSsoLoginWatched.ts` · `invokeAwsSsoLogin.integration.test.ts` case4.
