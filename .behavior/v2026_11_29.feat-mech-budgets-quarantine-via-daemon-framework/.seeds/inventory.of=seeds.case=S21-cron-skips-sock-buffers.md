# S21 — a cron tick skips; a sock message is buffered

## .said

yeah, for crons, dont allow concurrent ticks. for socks though, we need all messages enqueued thats right. and served via dequeue. like a buffer

## .settled

a cron never runs two ticks at once: a tick while a run lives is skipped. a sock enqueues every
message on arrival and serves the queue one run at a time, oldest first; no message is dropped.

## .landed

| where | what |
|---|---|
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget.layer/inventory.of=invariant.case=i005-live-invocations-fit-every-cap-above-them.md` | declared |
| `1.vision.yield.md` | q23 |
