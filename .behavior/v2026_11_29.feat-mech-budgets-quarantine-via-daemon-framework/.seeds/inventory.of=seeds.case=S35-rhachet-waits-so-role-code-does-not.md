# S35 — rhachet waits, so role code does not

## .said

now, how would rhachet expose a webhook or a websocket safely?

we want to pave that frame right?

and the whole point is that daemons and role authors don't have to build their own patterns of socks and crons, they can use the standard rhachet best practices -> avoid all the performance headaches

well, that sock events should go straight into the mech that is declared to consume it right? and that mech can decide what to do with each event

so in most cases, the rhachet frame enables the elimination of adhoc daemons, it just invokes those rhx mechs

and so in these cases, these socks and crons don't even need keeps, cause rhachet's frame does the heavy work and it already is measured for performance

so it's really just the sock and cron endpoint that gets measured against quarantine, which stacks even if that endpoint reaches out to some longlived daemon too

crons and socks can still allow keep. i literally said they COULD. they just don't have to, and shouldn't in most cases

## .settled

- the frame is paved so no role author builds a timer, listener, queue, retry, or event check
- a sock's event goes straight to the run of the one mech that declares the source; rhachet checks
  it is real and never interprets it
- the run of a cron or sock is what is measured and quarantined; a keep it talks to is measured
  apart, and the two stack
- a cron or a sock may name a keep; it need not, and in most cases should not
- rhachet opens no inbound port; a webhook reaches the box over a connection it dials

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | `.the philosophy` opener; the daemon framework bullets |
| `[i017]` | the safety laws |
| `case=14` [t2], `case=15` | the demos |
| `.fulcrums/` | F38 |
| `briefs/mech/philosophy.rhachet-waits-so-role-code-does-not.md` | the why |
| `briefs/mech/rule.forbid.mech.daemons.md` | the cue |
| `briefs/mech/catalog.of=mech._.md`, `kind=sock`, `kind=keep` | what is measured; the checks; may vs should |
| `briefs/domain.terms/term=mech.trigg.cron`, `term=mech.trigg.sock` | the disputes, resolved |
