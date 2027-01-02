# S36 — the tunnel now, the queue as a dream

## .said

these sound good! we can start with support for (a), add a dream for (b)? that way the github webhook forwards can still be grabbed already.

unless there's a simple way to do (b) that i'm not seeing?

## .settled

a `webhook` source ships in this pr as a tunnel the supervisor dials, so `gh webhook forward` works
at once. the queue that long-polls a role's own endpoint is a dream, with simpler routes to weigh
first: a cron as the catch-up, the service's own redelivery, a relay that buffers.

## .landed

| where | what |
|---|---|
| `.fulcrums/` | F38, ruled |
| `dreams/v2026_12_01.feat.sock-webhook-via-a-queue.md` | the queue, and the simpler routes |
