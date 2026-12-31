# S68 — each kind its own domain dir

## .said

why do you refuse to properly namespace. briefs/mech/socks/, not just mech; [cut];
.agent/repo=.this/role=any/briefs/mech/howto.feed-a-sock.example=sqs.md

also, shouldn't it be under briefs/behavior/domain=roles.mech.socks/ ?

yeah obviously it should. into their own subdomains. exactly.

[quotes the proposal: if socks move, the rest of `briefs/mech/` follows, to
`briefs/behavior/domain=roles.mech/` plus `domain=roles.mech.socks/`, `domain=roles.mech.crons/`, and so
on] and yeah, probably roles.mech.socks is best as the subdomain, but in mech.yml it's one sock

[quotes the proposal: rename the constraints' `role.mech.sock` to `roles.mech.socks`, so the dir and
the constraints match]

## .settled

the mech briefs sit at `briefs/behavior/domain=roles.mech/`, and each kind in its own peer dir:
`domain=roles.mech.{skills,hooks,crons,socks,keeps}/`. the subdomain name is plural; the `mech.yml`
key stays singular (`sock:`).

## .landed

| where | what |
|---|---|
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech*/` | the layout |
| the yield | every brief path |
| the constraint inventories | `subdomain=roles.mech.*` |
