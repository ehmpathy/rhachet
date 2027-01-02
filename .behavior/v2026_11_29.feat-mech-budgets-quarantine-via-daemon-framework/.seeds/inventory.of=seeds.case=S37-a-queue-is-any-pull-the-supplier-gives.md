# S37 — a queue is any pull the supplier gives

## .said

also,.... could we support this socks via queue subscriptions? i.e., even though rhachet can't prescribe how to supply a queue, it could make a simple interface via which you can supply any queue and we can read it? e.g., if you supply a getMessage operation, then we'll poll the queue and feed the sock, kinda like aws does for lambdas?

## .settled

a sock may subscribe to a queue through a generic interface: the supplier gives a `pull` and an
`ack` command, and the supervisor polls, runs each event, and acks it after the run ends under
budget, as aws lambda polls a queue for its function. rhachet carries no queue service code.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the `queue` contract |
| `.fulcrums/` | F40 |
