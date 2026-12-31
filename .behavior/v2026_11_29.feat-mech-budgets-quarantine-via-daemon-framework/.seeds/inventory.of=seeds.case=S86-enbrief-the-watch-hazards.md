# S86 — enbrief the watch hazards

## .said

and lets enbrief these as antipatterns and common hazards that we should help eliminate. stampedes, pollers, etc. ; also, it sounds like the idle detection isnt solved by the exchange cursor right? given that in those cases again it only invokes on changes, but not lack of them?

## .settled

the hazards of a hand-built watch are briefed as forbid rules, indexed by one catalog, so a role
author meets the cure before the hazard. a change-driven cursor never wakes for an absence;
idleness needs its own mechanism.

## .landed

| where | what |
|---|---|
| `domain=roles.mech.triggs/rule.forbid.mech.pollers.md` | the hazards, collapsed into one rule (S91): stampede, poller, hand-built idle or life check, re-read of a source |
| F61 | idleness is a deadline, not a cursor event |
