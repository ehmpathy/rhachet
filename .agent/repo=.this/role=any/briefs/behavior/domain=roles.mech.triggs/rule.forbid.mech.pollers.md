# rule.forbid.mech.pollers

> **never ask "did it change?" on a clock. subscribe to the stream that says so.**

a mech waits on one of two: a **time** (a cron) or a **stream** (a sock). every stream a role needs
is a subscription away:

| to learn… | subscribe to |
|---|---|
| what a clone did | its exchange stream |
| whether a clone is blocked or dead | its liveness stream |
| whether a clone went still | its idleness stream |
| what an upstream did (github, slack, sqs) | its publisher's sock (`../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`) |

the three of a clone are declared, and rhachet doesn't publish them yet (`../../define.clone.lifecycle.streams.md`).

a poller pays on every tick, learns late, and multiplies with the sources it watches. a
subscription pays only when the source changes, and with no change costs naught.

## .the test

> **what fraction of its wakes find real work?**

most → a schedule, legitimately a cron. few → a poller; subscribe instead.

| when… | then… |
|---|---|
| a cron's skill loops over every crew, repo, or pull | 🔴 the strongest cue: a stampede. a subscription per source |
| a skill compares a mtime, a hash, or a count to its last value | that comparison is the event a stream would hand you |
| a skill checks "has it gone quiet?" or "is it alive?" | the idleness or liveness stream; a hand-built timer dies with what it watches |
| a skill re-reads a transcript or a feed another watch already reads | subscribe to the stream; it reads once for every subscriber |
| a fact carries only an `exid`, so its consumer reads the source back | a poller in disguise (`rule.forbid.thin-notifications`, architect) |
| a loop `sleep`s between checks | `rule.forbid.mech.daemons.md` refuses it first |

## .the one allowed poll

an upstream with no feed at all (a vendor page, no webhook): one cron per upstream, never per item,
at the slowest period the use case bears. it fetches once and sets only the changes into a sock,
so every consumer stays a subscription, and a feed, once offered, replaces the cron with no
consumer change. it is a publisher, honestly named a poll.

## .the ladder

one want, "tell me when github changes", at three rungs. each is cheaper than the one before it:

| rung | what runs | what an idle hour costs |
|---|---|---|
| a keeper whose kept process loops and asks | one process, all hour | its ram, all hour, and every check |
| a cron that asks on each tick | one short invocation per tick | every check |
| a sock on the upstream's own events | one invocation per event | naught |

a cron that asks an upstream with a feed is still a forbidden poller. an author short of time may ship it first,
as an mvp, and know it for what it is: the rule stays, the review still flags it, and the sock is owed.

## .enforcement

- a periodic check for change, for stillness, or for life, where a stream says it = **blocker**
- a periodic wake whose count scales with the sources watched = **blocker**
- the one allowed poll at a period faster than its use case needs = **nitpick**

## .see also

- `rule.forbid.mech.daemons.md` — the parent: a role never builds its own wait
- `../../define.clone.lifecycle.streams.md` — exchange, liveness, idleness: what rhachet core
  publishes about a clone
- `../domain=roles.mech/catalog.of=mech._.md` — cron and sock, the two waits
