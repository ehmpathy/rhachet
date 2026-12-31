# S65 — a keep starts on boot, not by a cron

## .said

no i mean why do we even have this [quotes the draft: a keep `github.forward`, and a cron
`github.forward.ensure` every 60s that starts the keep only if no copy lives]; shouldn't we just be
able to start the sock with the keep? why a cron? i.e., is it really necessary to have a cron and a
sock and a keep? can't an rhx skill onBoot simply start the keep? or is the cron a healthcheck, which
then already doubles as the starter?

## .settled

a publisher keep is started by a skill an `onBoot` hook invokes, if no copy lives; no cron exists only
to start a keep.

## .landed

| where | what |
|---|---|
| `howto.feed-a-sock.example=github` | `onBoot` → `github.forward.ensure` |
| `case=14` [t2] | the keep started on boot |
