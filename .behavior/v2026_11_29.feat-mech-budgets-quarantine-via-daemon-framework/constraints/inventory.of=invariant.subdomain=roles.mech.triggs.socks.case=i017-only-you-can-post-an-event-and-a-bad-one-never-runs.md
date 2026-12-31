# i017 — only you can post an event, and a bad one never runs

## .statement

**who may post**: a process of the box's own user, on this box. no part of a sock listens on a network.

**what runs**: an event that

- has an `exid` and a `body`, a `kind` where an entry on its sock filters, and no `occurredAt` that is not an iso stamp (F348)
- is new (`[i018]`), at most `'KiB 256'` (F123), and within the event rate

a repeat is told so, and is no refusal. any other that fails is refused, recorded (`[i013]`), and strikes no one. its `body` is data: rhachet never reads it, and it never becomes
command text. whether an upstream is who it says (a webhook signature) is the publisher's to check.

## .baseline

- a process of another user on the box cannot set an event into `github.events`
- one github delivery set twice: the first reads `kept` and runs; the second reads `repeat`, and runs naught

## .boundary cases

- a line with no `kind`, where some entry filters: refused, the filter named, so it never misses in silence (F90)
- a line whose `kind` no filter matches: a good event; `[i019]`
- a flood past the event rate, counted for each recipient: the excess is refused
- an event for a clone that is not live, or whose actor has no entry on the stream: refused, the clones that could take it named
- a publisher that listens on a port (`gh webhook forward`): its own, not the sock's; a keeper, if a skill starts it

## .break paths

- a sock served by a network listener · an event taken from argv or env · a body pasted into a command line · a filter that
  reads a body

## .demo

`case=15` [t0], [t1]
