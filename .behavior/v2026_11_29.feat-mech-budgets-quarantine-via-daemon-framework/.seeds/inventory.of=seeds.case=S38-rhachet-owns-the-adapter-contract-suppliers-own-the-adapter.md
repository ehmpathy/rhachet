# S38 — rhachet owns the adapter contract, suppliers own the adapter

## .said

yeah let's catalog the 4 sock mechanisms. and now let's be a bit more clear. what adapter contract does rhachet supply and what adapter implementation examples do suppliers of that adapter supply. let's demonstrate the clear separation of concerns and razor out any violations of generality. cause rhachet is of course agnostic of anything beyond the adapter plug itself

## .settled

the sock catalog declares what rhachet supplies (the event line and the source contracts) apart
from what a supplier supplies (an adapter per service). every line of rhachet that would change if
a service changed moves into an adapter: the webhook path, the websocket client, the signature
check.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the seam, the event line, the contracts, the adapters by supplier |
| `.fulcrums/` | F40; F37 and F39 superseded |
