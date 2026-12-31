# S89 — three clone streams: exchange, liveness, idleness

## .said

oh i see. so liveness and idleness will be streamed out by rhachet in a separate behavior. separate to the exchange subscription, a liveness and idleness subscription can be requested ?

lets use the triple of [exchange stream, liveness stream, idleness stream]

## .settled

rhachet streams three facts about a clone, each its own behavior and its own subscription: the
**exchange stream** (what it does), the **liveness stream** (whether it is alive and can hear),
and the **idleness stream** (whether it has gone still). a subscriber requests each apart.

## .landed

| where | what |
|---|---|
| F62 | the triple; liveness on the reach transitions; the subscription and event shapes, best-guessed |
| the tactics and their examples | `subscription` over the exchange stream; `deadline` over the idleness stream and the liveness stream |
| the timeline view, use case 2 | the three streams |
