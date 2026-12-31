# S91 — the tactics collapse into two rules

## .said

now, given we have subscriptions that can consume stream.of={exchange,idleness,liveness}, then dont the tactics we've accrued and their associated hazards pretty much collapse into choice of subscription or schedule ? sock or cron?

so then we can eliminate the tactics briefs and collapse the rules to simply forbid pollers, since folks should be able to get all they need from subscriptions ?

and then do we even have any usecases that fit crons still that we're aware of ? and yeah, rule = forbid.adhoc-pollers too ; and shouldnt those two rules be under the role.mechs/ subdomain ?

yeah, forbid.mech.pollers, forbid.mech.daemons

## .settled

with the three clone streams, a mech waits on one of two: a time (cron) or a stream (sock); the
rest are options of a subscription. the tactics briefs go; two rules stay, in the mech domain:
`rule.forbid.mech.pollers` and `rule.forbid.mech.daemons`.

## .landed

| where | what |
|---|---|
| `domain=roles.mech.triggs/rule.forbid.mech.pollers.md` | new: subscribe, never poll; the one allowed poll |
| `domain=roles.mech.triggs/rule.forbid.mech.daemons.md` | renamed from `rule.forbid.adhoc-daemons` |
| `domain=roles.mech/tactics/` | removed, with its antipattern rules |
