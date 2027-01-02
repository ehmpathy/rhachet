# S41 — socket is rhachet's own onlylive adapter

## .said

and what would we call this BrainSockAdapter? like we have a BrainHookAdapter? (and maybe a RoleSockAdapter, like we have RoleHookAdapter?); and why wouldn't socket fit into onlylive? as a prefilled socket:// and also, if this is the generalization, then why doesn't rhachet just create an adapter that makes it easy to turn onlylive and buffered adapters into unix sockets?

that way rhachet just makes it safe and easy to create sockets from whatever their upstream may be. and they can decide how they want to implement the socket

## .settled

- two tiers only: `onlylive` and `buffered`. a local socket is rhachet's own `onlylive` adapter,
  declared `run: socket://<name>`
- the plug stays an adapter's stdout, under the supervisor; the supervisor converges every source
  onto one event queue per sock. a socket as the common plug would lose the ack and mark link and
  let an unsupervised process feed a sock
- rhachet makes it safe and easy to turn any upstream into a sock; the supplier decides how its
  adapter reaches that upstream
- the declared shapes are `SockSource` and `SockEvent`; an adapter is commands, never a code plug,
  so neither `BrainSockAdapter` (a brain is no sock supplier) nor `RoleSockAdapter` names it

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the two tiers, `socket://`, the plug |
| `.fulcrums/` | F40 |
| `term=mech.trigg.sock._.choice.reason.md` | the name disputes |
