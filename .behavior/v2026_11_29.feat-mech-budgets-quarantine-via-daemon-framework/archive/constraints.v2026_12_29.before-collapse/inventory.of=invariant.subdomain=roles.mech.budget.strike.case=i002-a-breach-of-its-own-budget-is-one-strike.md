# i002 — a breach of its own budget is one strike

## .statement

each cancel for a breach of the mech's own budget writes exactly one strike, which names the key it
broke and the measured value; a sock event's retry is the one case that writes none until its last try. this entry is the one home of which acts strike; every other entry
cites it:

| act | strike |
|---|---|
| a cancel at a key of the skill's own budget | one, on the skill and the trigg that ran it |
| a skill or hook start refused past its own `proc.width` | one, on the skill and the trigg (F66) |
| a cron tick skipped, or a sock event left `kept`, at its `proc.width` | none (F66) |
| a kept process past its keeper's caps, found by the next run of rhachet (`[i012]`) | one, on the keeper and the trigg that started it |
| a refusal of a skill that another skill called through `rhx` | none on the caller (`[i007]`) |
| a run that no budget reaches (`[i008]`) | none: it is measured only |
| an orphan found at exit (`[i012]`) | one, on the skill and the trigg, `key: orphan` |
| a flood of events past the event rate (`[i017]`) | none: the flood is refused and recorded, and strikes no one |
| a refusal or cancel for a shared cap (the role's or repo's `budget.sum`, `[i010]`) | none: the role was full, the mech not at fault |
| a run spread by an `iron.*.rate` (`iron.cpu.rate`, `iron.disk.rate`) | none: a rate spreads, always (F88) |

each key of a mech's own budget answers a run that passes it in one of two ways, a term pair: a rate **spreads** it (slowed,
unstruck, so the same work takes more time); every other key **strikes** it (`term=mech.budget.spread`,
`term=mech.budget.strike`).

two senses of rate, never one: an `iron.*.rate` caps how fast a run may use a resource, and spreads
it; the event rate of a stream caps how many events may arrive per window, and refuses the excess; it strikes no one.

## .baseline

`eco.burn` cancelled at `time.cpu` leaves one strike: `struck: 1 · key time.cpu · value PT1.21S`.

## .boundary cases

- two keys broken at once: one strike, which names each key it saw broken
- a crash after the cancel and before the strike: one strike after recovery, never zero, never two
- a strike that cannot be written (a full disk): the cancel still lands; stderr and the next boot
  say the strike was lost, why, and the fix
- a run spread until it passes `time.wall` or `time.cpu`: struck on that key, never on the rate. the
  strike says how long it was spread, and by which rate
- a run that writes past both `iron.disk.size` and `iron.disk.rate`: the size decides. the write that
  does not fit is refused and struck, however slow it came
- a rate under `budget.sum`: the sum of live runs is spread, never cancelled
- a keeper's rate: spreads the run and the kept process; the keeper is never struck for it
- `iron.disk.size`: a size, so a breach cancels and strikes, like `iron.ram.size`; the
  breach is the first write that does not fit, and that write never lands. a run that starts with its
  mech's dir already full may start, read, and clean up (F81)
- a sock event whose run is cancelled and retried: one strike for the poison event. a retry's cancel is `struck: 0`, and
  the event's last try strikes (`[i018]`)
- a flood of events past the event rate: the excess is refused and recorded; no skill is struck

## .break paths

- two invokers that each record one strike for one run · a retry of the write that appends twice ·
  a crash that leaves the cancel with no strike · a spread run read as a breach · a shared-cap
  cancel that writes a strike · a flood that strikes

## .demo

`case=2` · `case=3` · `case=11` [t0], [t4] · `case=1` (a spread run) · F88
