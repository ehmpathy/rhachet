# S67 — `rhx socks event set|get`, and the ledger

## .said

rhx socks event set|get ? can we get if an event was set? and can we auto capture a log of all the
events that landed into a sock by default with a ttl on size ?

that would grant great observability

and enable get operations

per rhx socks event

log vs ledger, ledger

ledger vs journal

## .settled

the verbs are `rhx socks event set` and `rhx socks event get`. every copy of a sock records each event
it keeps, by default, in its ledger, capped by size (`ledger.bytes`). `get` reads one event's status
by `id`, or the latest history. the word is `ledger`, over `log` and `journal`.

## .landed

| where | what |
|---|---|
| F45 | resolved: `rhx socks event set` |
| the sock catalog | `.the ledger`; `.the event line` |
| `case=15` [t3]; `case=_` `frame.sock.event.status` | the get |
| F52 | `ledger` now names two records; qualify |
