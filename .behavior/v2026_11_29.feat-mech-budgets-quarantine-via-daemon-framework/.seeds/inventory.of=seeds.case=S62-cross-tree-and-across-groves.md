# S62 — cross tree, and across groves

## .said

yeah i like this a lot; [quotes `echo '{"body":"pr 42 got a review"}' | rhx sock send --uri
socket://@tree/.agent/.socks/repo=bhuild/role=gitwatch/github.events.sock`] how would crosstree work?

so why don't we always mandate this and just allow for tree=@this and clone=@self to make it explicit?
[quotes the address table: `socket://tree=<tree>/.socks/…` another tree's socks, same box;
`socket://tree=<tree>/clone=<clone>/.socks/…` a specific clone's socks, in any tree]

agreed. relays that need to cross groves would have to be built by roles. but that's possible right?
[quotes the proposal: a unix socket is local to one box; a sender on another box would go through the
phone's grove connection, or a publisher on the target box; rhachet would never relay socket traffic
between boxes] we should enbrief that howto too

## .settled

a sender may address another tree's copy on the same box; the tree is always named, never implied by
magic. a feed across boxes is a relay a role builds; rhachet never relays socket traffic between
boxes. the relay is demoed in a howto.

## .landed

| where | what |
|---|---|
| the sock catalog | `--for-tree`; an address never leaves its box |
| `howto.feed-a-sock.example=across-groves` | the relay |
