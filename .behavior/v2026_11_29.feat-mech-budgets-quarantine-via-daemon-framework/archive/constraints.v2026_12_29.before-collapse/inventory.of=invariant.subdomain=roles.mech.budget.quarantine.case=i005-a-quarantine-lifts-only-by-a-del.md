# i005 — a quarantine lifts only by an explicit `quarantine del`

## .statement

a quarantine lifts only by an explicit `quarantine del`, which any actor may run, a clone included, picked by
`--skill`, `--trigg`, and `--clone`, in any mix (a left-out one means all). it lifts at once and clears the strikes of
what it lifts; the next run is watched as any run, and its next three strikes quarantine it again. no budget edit, env
var, or caller flag lifts a quarantine. (F105)

## .baseline

- a clone cuts the cost of `eco.burn` and runs `quarantine del --skill eco.burn --mode apply`: every quarantine of
  `eco.burn` goes and its strikes clear. were it still over budget, its next runs would be struck, and the third would
  quarantine it again
- `git.repo.test` is quarantined for `time.wall`. a mod raises its wall to 120s; the next call is still refused. a
  `del` lifts it, and the call after runs under 120s

## .boundary cases

- a del with no `--mode apply`: a plan; it names what it would lift, and lifts naught
- a quarantine of any trigg kind: one command for each. a keeper lifted runs again at its next call (`[i007]`)
- a `quarantine get` or `del` run while the guard of the seat is quarantined: it passes the guard, always (`[i006]`)
- `del --skill x` lifts all of x, on every trigg. `del --skill x --trigg cron://PT1H` lifts the one pair
- a `del` that sits inside a wider quarantine (`del --skill x --trigg cron://PT1H` where all of x is quarantined)
  lifts naught, exits 2, and names the wider one, with the `del` that lifts it
- a clone's copy of a sock: the del names the clone with `--clone @:<clone>`, and lifts that copy only
- a skill lifted again and again: allowed. each lift is a ledger record that says who ran it, and boot, stop, and
  `quarantine get` say how often it was lifted
- an env var or a caller flag that would skip or lift a quarantine: ignored on a production path
  (F69)
- a mod written before the count is reached: applies from the next run; strikes already counted stay
- a mod that lowers a budget: applies at once, to every later run
- a mod above the repo's budget: clamped, as any role value is (`[i008]`)
- the refusal of a quarantined skill: leads with `rhx roles mech cost`, then the del, then the mod, and a mod only with
  a measured figure in its `reason` (F28)
- a skill at its role's maximum: no mod can raise it, so the refusal names the upstream path alone

## .break paths

- a quarantine cleared when a budget changes · a strike window reset by a budget edit · a lift by an env var · a
  lift with no ledger record · a kind of mech that no del can lift

## .demo

`case=8` · F28 · F105
