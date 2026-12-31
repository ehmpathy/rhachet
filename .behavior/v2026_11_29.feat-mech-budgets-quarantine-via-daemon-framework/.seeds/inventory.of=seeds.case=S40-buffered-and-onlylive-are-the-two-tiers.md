# S40 — buffered and onlylive are the two tiers

## .said

buffered and onlylive, rather than buffered + unbuffered, as the peer terms for the two tiers of socket?

## .settled

the two remote sock tiers are `buffered` and `onlylive`, and they are the `from:` keys themselves:
`from: { buffered: { pull, ack } }` and `from: { onlylive: { run, catchup? } }`. `stream`,
`queue`, and `unbuffered` are not keys.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the keys |
| `.fulcrums/` | F40 |
| `term=mech.trigg.sock._.choice.reason.md` | the dispute, resolved |
