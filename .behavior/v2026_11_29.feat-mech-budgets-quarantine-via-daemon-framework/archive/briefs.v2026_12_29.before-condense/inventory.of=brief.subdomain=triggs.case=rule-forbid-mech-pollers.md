# brief: rule.forbid.mech.pollers

- **path**: `briefs/behavior/domain=roles.mech.triggs/rule.forbid.mech.pollers.md`
- **teaches**:
  - a mech waits on one of two: a time (cron) or a stream (sock); every other shape is an option
    of the subscription (batch size or age, the idle window, the liveness edges)
  - which stream answers which question: exchange, liveness, idleness, or an upstream publisher
  - the cues of a poller: a cron over every source (a stampede), a compare to a last value, a
    hand-built idle or life check, a re-read of a source another watch reads
  - the one allowed poll: an upstream with no feed, one cron per upstream, publishes only changes
- **draws from**: seeds S84–S91; fulcrums F60–F62; `define.clone.lifecycle.streams`
- **status**: written; the streams' commands and events are best-guessed (F62)
