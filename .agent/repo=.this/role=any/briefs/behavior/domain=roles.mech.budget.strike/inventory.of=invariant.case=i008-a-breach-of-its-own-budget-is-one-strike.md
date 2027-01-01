# i008 — a breach of its own budget is one strike

## .statement

a skill that breaks its own budget takes exactly one strike, which names the key and the measured value. what is not its
own fault never strikes. this is the one home of which acts strike:

| act | strike |
|---|---|
| a cancel at a key of its own budget | one |
| a call refused past its own `proc.width` | one (F66) |
| a hook that finds no room in 2 s | none: the brain's pace started it, not an invoker (F157) |
| a process left at the exit of an invocation whose skill is no keeper (`[i010]`) | one, `key: orphan`; for a sock's event too, at any try and in an invocation of many, since no event brought it about (F193) |
| a breach in a keeper's box, past its own ram or its own `proc.depth`, its own invocation at work or not, found by the next invocation of rhachet or by that one as it ends | one per breach, however many processes it cost: those ended less than a minute after its first are of that breach (F327), and for the depth it is one per time the box is ended (F329); on the keeper, at the time of each. that invocation's own record has no strike, so none counts twice (F170). where the box kept no times: one for the read, which says how many processes were ended (F132) |
| the same box, ended by a full `budget.sum` above it, or by a host out of ram | none; recorded, and told once (F325, F327) |
| a container's own limit, met inside the box | none: docker tells of it (F327) |
| an invocation whose process the kernel ends since the host is out of ram, with no limit of ours met | none (F327) |
| a hook ended at the `timeout` it declared, or just before the brain would end it, with no budget broken | none (F168) |
| a sock event whose every try is cancelled at a budget | one, at its last try; none for each earlier try. an event set for a clone strikes for that clone alone |
| a sock event whose invocation ends by itself with a bad exit | none, however many tries (F131) |
| an invocation of many events, cancelled at a budget or with a bad exit | none: which event it was no one can say, so they are split in tenths, till the bad one is alone, or every tenth has failed (F182, F202, F209) |
| an invocation that a budget reaches, ended by whoever started it: a ctrl-c, or an invoker that is gone | none, whatever it left alive (F183) |
| a cron tick missed, or refused for want of room, or a sock event left `kept` | none (F66) |
| a refusal or a cancel for a role's or a repo's `budget.sum` | none, an invocation that filled it by itself too: it broke no key of its own (F206) |
| an invocation that a person suspends with ctrl-z and brings back | none for the time between: it never counts toward `time.wall` (F210) |
| a refused invokee | none on the invoker |
| a flood past a stream's event rate | none: refused and recorded |
| an invocation slowed by an `iron.*.rate` | none: a rate slows, always (F88) |
| an invocation no limit reaches (`[i003]`) | none |

## .baseline

`eco.burn` cancelled at `time.cpu` leaves one strike: `key time.cpu · value PT1.21S`.

## .boundary cases

- two keys broken at once: one strike, which names both
- a crash after the cancel and before the strike: one strike after recovery, never zero, never two. the replay counts it at the
  time of the breach, and writes the marker where it is the third
- a strike that cannot be written (a full disk): the cancel still lands; stderr, and once more the first stop or boot after it, say the strike was lost (F238)
- a strike on a hook, a cron, or a sock, or one for a breach in a keeper's box, which no invoker sees: told once, with its time, at the next stop or boot of a clone that carries the role, a clone enrolled with `-p` aside; a stop hook's own, at that very stop (F248). so no turn ends with a hook's strike, or its quarantine, untold (F238, F240, F241)
- an invocation slowed until it passes `time.wall`: struck on the wall, and the strike says which rate slowed it, for how long
- a hook with `iron.disk.size: 'B 0'` that prints: unstruck, however much it prints (F323)
- an invocation past both `iron.disk.size` and `iron.disk.rate`: the size decides, and the write that does not fit never lands

## .break paths

- two invokers that each strike one invocation · a retry of the write that appends twice · a slowed invocation read as a breach · a
  shared limit, a full host, or a flood, that strikes · one leak that ends three workers, read as three breaches

## .demo

`case=2` · `case=3` · `case=11` [t0], [t4] · `case=1` (a slowed invocation)
