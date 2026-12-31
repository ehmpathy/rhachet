# S93 — rhachet supplies the streams and the pulse

## .said

yep, so they read their observations on their notifications feed every 15min. and they get notified of escalations immediately.

so thats something that the superviser can build themselves, but what rhachet provides is the ability to subscribe to any of these events. right?

and fundamentally, everything that they can possible care about breaks down into the clone.lifestream.of={exchange,idleness,liveness} or they just need the ability to wake on a pulse via cron.

so rhachet supplies these fundamentals

## .settled

- an event a director hears is an **escalation** (wake now) or an **observation** (appended to its
  feed, read every 15 minutes)
- which event goes where, the feed, and the digest are the supervisor role's to build
- rhachet supplies the fundamentals: the **lifecycle streams** (the name settled in S96), each
  subscribable into a sock, and the **pulse**, a cron
- bound: a fact from outside the clones (a github approval) rides an arbitrary stream its own
  publisher feeds; rhachet's sock takes it alike

## .landed

| where | what |
|---|---|
| `1.vision.experience.case=17.a-directors-day.md` | escalation · observation; `.who builds what` |
| `1.vision.experience.dimensions.md` | axes N (source) and O (reaction) |
| F63 | the role owns the route of each event |
