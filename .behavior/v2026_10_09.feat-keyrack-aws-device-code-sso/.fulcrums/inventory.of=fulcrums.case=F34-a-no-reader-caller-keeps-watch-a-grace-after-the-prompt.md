# F34 — a no-reader caller keeps watch a short grace after the prompt is out

**the fork:** (a) a caller with no live reader detaches in the same tick its prompt renders · (b) it keeps watch a short grace (1s) once the prompt is out, then detaches.

**taken:** (b).

**why:** under (a), a login that ends at once — an instant approval, or a cli that faults right after its url — reads `not yet approved`, exit 2, though its true result is one poll tick away. a browser-flow prompt settles at once, so the window was near zero. ci caught it: main's renew journey (`keyrack.status.renew.acceptance.test.ts` [t9]) unlocked through a pipe while the mock login ended in the same instant, and the unlock reported a detach. under (b) such a run reports its real end; a robot whose human must still approve detaches as before, one second later.

**rework:** clean — one constant (`DETACH_GRACE_MS` in `watchAwsSsoLoginPoller.ts`) and one pure transformer (`asAwsSsoLoginDetachCause`); set the grace to 0 to restore (a).

**confidence 80%:** the grace length is a guess; it trades one second of a robot's wait for a true result on a fast end.

**where:** pr #917 ci, after the rebase onto main.
