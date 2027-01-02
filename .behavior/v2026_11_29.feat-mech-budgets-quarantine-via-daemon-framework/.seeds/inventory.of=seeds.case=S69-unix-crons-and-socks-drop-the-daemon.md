# S69 — unix crons and socks drop the daemon

## .said

so if we can use unix socks, socks leave the daemon right? then can we use unix crons and drop any
remnant of a stateful daemon there too?

and what's this? [quotes the proposal: a cold rhx start per event, about 300ms, fine for webhooks
and alarms]; and yeah, with this updated unix based sock and cron pattern, we can totally eliminate
the need for daemons -> great

so archive the daemon docs within the route/.archive

## .settled

no daemon remains: an os timer wakes each cron tick, an os socket each tree sock event, each one short
`rhx` run; every fact lives on disk under a lock. the cold start per wake is the known cost, cut by
the bun fast path. the daemon artifacts move to `$route/.archive/`.

## .landed

| where | what |
|---|---|
| F47 | ruled; supersedes F9, F31, F46 |
| `.archive/archive._.md` | the daemon docs |
| the yield | `.the frame — no daemon`; the cons |
| `case=6` | a cron under an os timer |
