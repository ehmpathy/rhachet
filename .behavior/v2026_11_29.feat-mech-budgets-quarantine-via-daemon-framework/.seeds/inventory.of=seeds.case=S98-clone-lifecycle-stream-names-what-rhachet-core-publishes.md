# S98 — `clone.lifecycle.stream` names what rhachet core publishes

## .said

should we just call them clone.streams ? i.e., the sterams that the clone emits? are those going to be clear enough to disambiguate against the streams the clone subscribes to via socks?

yeah a clone may be able to publish any streams since it could entool watchers on its work and publish other events from its skilsl too. so `clone.lifecycle.stream` is what distinguishes the streams that the rhachet core publishes. agree?

## .settled

- a clone may publish arbitrary streams from its own skills; "clone streams" would not tell those
  apart from rhachet's
- **`clone.lifecycle.stream`** names only what rhachet core publishes about a clone: exchange,
  liveness, idleness
- its peer for a mech is **`mech.lifecycle.stream`**: quarantine (best guess; a mech's lifecycle,
  not a clone's)
- **lifecycle streams** stays the family name across both

## .landed

| where | what |
|---|---|
| `define.clone.lifecycle.streams.md` | the two subjects, the family name, arbitrary streams by any publisher |
