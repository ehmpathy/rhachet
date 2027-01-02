# i017 — only a sound event starts a run, and its body is data

## .statement

only an event that is well-formed (an `exid` and a `body`; a `kind` where an entry on its sock filters), new
(no `exid` the event ledger records, `[i019]`), small (under the sock's byte cap), and within the sock's
`rate` starts a run. an event that fails is refused, recorded, and starts no run, and strikes no one; a repeat is answered
`repeat`, and starts none. a filter reads an event's `kind`, and only that. rhachet never reads a `body`,
and a `body` never becomes command text. authenticity of an upstream (a webhook signature) is the
publisher's to check before it sets the event.

## .baseline

a publisher sets one github delivery twice, both with `exid: gh:<the delivery id>`: the first reads
`kept` and runs; the second reads `repeat`, is recorded, and runs naught.

## .boundary cases

- a line with no `exid` or no `body`, or not json: refused, recorded `malformed`
- a line with no `kind`, set into a sock where some entry filters: refused, the filter named, so it never
  misses every filter in silence (F90)
- a line with no `kind`, set into a sock whose every entry has `filter: null`: sound
- a line whose `kind` no filter matches: sound; `[i020]`
- an `exid` set again: a repeat or new, per `[i019]`
- a flood past the sock's event `rate`: the excess is refused and recorded; it strikes no one
- an event the run ignores: still a run, recorded, under budget
- the byte cap and rate default: set at criteria

## .break paths

- a body pasted into a command line · a filter that reads a body · a check done by each role's own code ·
  a repeat run twice

## .demo

`case=15` [t1]
