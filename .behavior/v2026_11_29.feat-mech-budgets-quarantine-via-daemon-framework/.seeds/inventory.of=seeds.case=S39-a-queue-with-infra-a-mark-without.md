# S39 — a queue with infra, a mark without

## .said

for example, we need to support (1) github event subscriptions, (2) slack event subscriptions; and we want anyone who has infra available to be able to wire it through a queue OR if they don't, be able to fallback to a non buffered option + instead use a watermark to catchup to what they missed when they revive. that's probably the two general patterns.

## .settled

two remote patterns, each for github and for slack: a supplier with infra wires the service
through a `queue`; one without uses an unbuffered `stream`, and on revival a `catchup` reads what
was missed since the last mark rhachet kept.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | `stream: { run, catchup }`, the `mark`, the adapters by supplier |
| `.fulcrums/` | F40 |
