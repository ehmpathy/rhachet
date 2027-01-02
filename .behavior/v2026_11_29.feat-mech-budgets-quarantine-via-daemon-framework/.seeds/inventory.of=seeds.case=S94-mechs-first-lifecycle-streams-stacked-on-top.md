# S94 — the mechs first; the lifecycle streams stack on top

## .said

and in this behavior, we ship the ability to subscribe to mechs via socks, to schedule mechs via crons, to preserve mechs via keeps, and to execute mechs via skills. right? and then we stack ontop of that the primitives of clone.lifestreams in the cursor based exchange stream and breach based liveness and idleness event streams ; right?

ok so lets catch this seed and lets formalize this

## .settled

two layers, and a third that is never rhachet's:

| layer | what | ships in |
|---|---|---|
| 1. the mech kinds | skill (execute) · hook (on a brain event) · cron (schedule) · sock (subscribe) · keep (preserve), each under a budget, strikes, quarantine | this behavior |
| 2. the lifecycle streams (named in S96) | the cursor stream: exchange · the breach stream: liveness, idleness, quarantine (S95); each a subscription into a sock | the cursor stream: `beav/feat-intake-cursors-v2`; the breach stream: a todo |
| 3. the policy | what an event means, escalate or observe, the feed, the digest | the subscriber's role |

- hook is the fifth kind, absent from the said list; it stays in layer 1
- the subscription command ships with layer 2; layer 1 ships the sock it delivers into

## .landed

| where | what |
|---|---|
| `domain=roles.mech/catalog.of=mech._.md` | `.the layers` |
| `define.clone.lifecycle.streams.md` | the families and members |
| `1.vision.yield.md` | `.what this builds` scope line; `case=17` demo line |
