# S88 — tactics are general; use cases are their examples

## .said

also, we should enbrief tactics for common patterns based on these primitives. common usecases

well, how about hazards go under tactics ? and crew idle alert and blocked alert are not tactics, that's examples of general tactics. don't overfit

idle alert = example of the general tactic of deadline

rule.forbid.mech.antipattern=deadline.selfhosted.md is a rule about those patterns

## .settled

a tactic is a general shape (schedule, subscription, deadline, ...); a use case such as the crew
idle alert is an example of one, never a tactic. antipatterns live under the tactics, and each rule
names the tactic it misbuilds: `rule.forbid.mech.antipattern=<tactic>.<shape>.md`.

## .landed

| where | what |
|---|---|
| `domain=roles.mech/tactics/` | the tactics and their antipattern rules; since removed (S91) |
| `domain=roles.mech.triggs/rule.forbid.mech.pollers.md` | what survived the collapse (S91) |
