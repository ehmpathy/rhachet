# S66 — the send verb addresses a sock by flags

## .said

actually, pros and cons `rhx roles mech sock` vs `rhx sock`; maybe `rhx sock` given that it's a
primitive that is separate to the socks that a role has?

ok, then how about `rhx sock --send @stdin --to @:clone | omitted, if to the whole tree`? and then
there's no at: tree

let's refine the sock address plz

rhx socks send --into $sock [--for-clone $cloneAddr|--for-tree $pathToTree] --what @stdin ?

or, to be symmetric with rhx roles, maybe `rhx socks set --into-sock $sock --for-tree $path
--for-clone $clone --what @stdin`

## .settled

a sock is a primitive, so its verbs sit at `rhx socks`, plural like `rhx roles`. a sender addresses a
sock by flags, never by a uri: `--into-sock`, `--for-tree`, `--for-clone`, `--what @stdin`. the
verb name settles in S67.

## .landed

| where | what |
|---|---|
| F45 | the root `rhx socks` |
| the sock catalog | `.the address` |
