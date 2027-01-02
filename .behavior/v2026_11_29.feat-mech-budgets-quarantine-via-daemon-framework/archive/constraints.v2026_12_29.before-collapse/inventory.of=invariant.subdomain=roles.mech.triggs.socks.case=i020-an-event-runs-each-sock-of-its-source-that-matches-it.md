# i020 — an event runs each entry on its sock that matches it, and no other

## .statement

a sock belongs to no role. each event set into it runs each entry, of any role, that names the sock and whose filter
matches the event's `kind`, an entry with `filter: null` included, and no other. each of those entries answers for the
event alone: its own run, record, and retries. rhachet never carries an event from one sock or copy to another, and an
entry never says what feeds it. who runs a publisher: `[i013]`.

## .baseline

- two entries of `ehmpathy/mechanic` name the sock `github.events`; one filters `review`, the other `check`. a review
  event runs the first; a check event runs the second
- `bhuild/gitwatch` and `ehmpathy/mechanic` both want github events. each has an entry on `sock://github.events`; one
  publisher sets each delivery into the one sock, and the copy's ledger keeps it once, with a status per entry
- the tree's copy of `github.events` exists. no `gh webhook forward` runs until the role's `onBoot`
  hook invokes the keeper `github.forward`; with its kept process down, the sock is live and idle

## .boundary cases

- an event no entry matches: answered `filtered`, exit 0; no record, no run (F90)
- an event two entries match: both keep it and both run; one that fails never blocks the other
- an event two entries match, one of them quarantined (its skill on this sock): the other keeps it, and the reply names
  the one skipped. all of them quarantined: refused, exit 2 (F73)
- an entry added to a sock: it sees new events only. an entry removed: its owed runs drop, each recorded
- an event two entries match, one of which cannot keep it (over rate, ledger full): the set is refused, and
  the sender sets it again; where it was kept the first time, it reads `repeat` and runs once
- a flood above the event rate: refused and recorded; it strikes no one
- two entries alike in `source` and `invoke`: refused where authored; widen the `filter`
- the tree's run passes an event to a clone's copy: a set, by the run, into that copy; never a route
  inside rhachet
- a publisher that a keeper skill leaves alive: measured and struck as that keeper, apart from the entries (`[i007]`)
- a publisher outside rhachet (a systemd unit, a shell): allowed; the user gate still applies
  (`[i016]`)
- a publisher of rhachet core (a clone lifecycle stream, `define.clone.lifecycle.streams.md`):
  allowed, no exception; it sets events through the same set, and the entry never names it
- catch-up after downtime: the publisher's own, from its own watermark; the `exid` dedupe absorbs any
  overlap within the event ledger's reach (`[i019]`)

## .break paths

- a filter that matches part of a `kind`, so `review` runs for `review.dismissed` · an event that matched no
  entry, reported as `kept` · one entry's failure that stops a peer's run · a rule in rhachet that picks an
  entry by an event's body · a per-role socket for one source · a declaration that names a feeder

## .demo

`case=14` [t2] · `case=15` [t0], [t1]
