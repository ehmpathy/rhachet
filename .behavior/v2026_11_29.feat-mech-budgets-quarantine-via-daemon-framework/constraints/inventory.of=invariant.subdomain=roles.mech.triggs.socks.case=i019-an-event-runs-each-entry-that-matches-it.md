# i019 — an event runs each entry on its sock that matches it, and no other

## .statement

a sock belongs to no role. each event set into it runs every entry, of any role, that names the sock and whose filter
matches the event's `kind`, `filter: null` included, and no other. each entry answers for the event alone: its own invocation,
record, and retries. rhachet never carries an event from one sock to another, and an entry never says what feeds it.

an event says whom it is for. set with no clone, it is for the tree, which is everyone: each matched entry of the tree
runs once, never once per live clone. set for a clone, it is for that clone alone: each matched entry of that clone runs,
for it. an invocation that wants each clone told sets one event per clone.

## .baseline

- two entries of `ehmpathy/mechanic` name `github.events`; one filters `review`, the other `check`. a review event runs the
  first alone
- `bhuild/gitwatch` wants github events too. its entry names the same sock; one publisher sets each delivery once, and
  both roles run

## .boundary cases

- an event no entry matches: `filtered`, exit 0; no record, no invocation (F90)
- two entries match and one fails: the other still runs
- two entries match and one is quarantined: the other keeps the event, and the reply names the one skipped. both
  quarantined: refused, exit 2 (F73), whether or not a third entry is out of view (F273)
- two roles on one sock, and one that can't be read for now, or that this checkout hasn't: a new event is `kept`, the entry in view runs where it fits, and the other has it, where it fits, once it is back in view (F266)
- a filter narrowed, with events owed that it no longer wants, tried or not: none of them runs once an init has installed it. a filter widened: each owed one runs, with the tries it had (F318)
- an entry added: it sees new events only
- an event for the tree, with three clones live: each matched entry of the tree runs once, not four times
- an invocation that passes an event on to a clone: a set for that clone, by the invocation; never a route inside rhachet

## .break paths

- a filter that matches part of a `kind`, so `review` runs for `review.dismissed` · an event that matched naught, reported
  as `kept`, with each entry in view · one that matched naught of what could be read, reported as `filtered` · one entry's failure, or one role's typo or removal, that stops a peer's invocation · a socket per role for one stream

## .demo

`case=14` [t2] · `case=15` [t0], [t1]
