# domain.term.choice.reason: source

## .etymology

a source is where a flow comes up. for a trigg it answers one question, whatever the kind: why it runs.

## .evidence

| role wants | without a source | with a source |
|---|---|---|
| one reaction to github events | one entry | one entry |
| one reaction to reviews, another to checks | one skill that branches, under one budget and one quarantine | two entries on `sock://github.events`, each with a `filter` |

## .disputes

### dispute: a cron has no source — raised 2026-12-28 — status: RESOLVED (it does)

- claim = a source is a place events come from; a duration is not, so a cron keeps a bare `every`
- counter = the field asks what fires the trigg. the clock is an answer, as a brain event is
- resolution = a cron has a `source`. one field, one question, on every trigg (F89). its form is settled below

### dispute: `source` reads as an upstream — raised 2026-12-28 — status: RESOLVED (allowed, with the bound stated)

- claim = a reader sees `source: github.events` and expects rhachet to connect to github
- counter = the publisher is declared beside it, as a keeper or a cron, and an event set with no publisher
  works the same
- resolution = `source` stays; its `.what` says a sock's is local (F41, F90)

### dispute: a sock's source as a name, or as a command — raised 2026-12-29 — status: RESOLVED (the command)

- claim = `source: 'github.events'` is short, and rhachet runs no command there, so a command would mislead
- counter = a bare name does not say what it names. a sock receives the same event that a `get` prints, so the
  command is true, and a reader can paste it
- resolution = `rhx get sock://github.events --output echo` (F94, F95). rhachet takes the name from it, and the
  field's doc says it is never run

### dispute: a keeper has a source — raised 2026-12-29 — status: RESOLVED (it has none: it is a skill)

- claim = a keeper's `reason` answers the source's own question, why it runs
- counter = a call starts a keeper, as it starts any skill, so no source says why. its `reason` says why a process stays
  up, which is `keeper.reason`, on the skill. why a key sits above the default is `budget.reason` (F97, F106; S148, S150, S153)
- resolution = a keeper is a skill with `keeper: { reason }`, and a trigg's `source` is always an address or a command

### dispute: a sock's `batch: true` — raised 2026-12-29 — status: RESOLVED (`--limit`, in the source)

- claim = how many events one invocation takes is the entry's to say
- counter = the source is already the command that gets the events, and that command has a `--limit`
- resolution = `rhx get sock://<source> --output echo --limit 100` (F99)

### dispute: a cron's source as `cron://` — raised 2026-12-29 — status: RESOLVED (`cron://`)

- claim = `rhx get cron://PT1H --output echo` gives a cron and a sock one form of source, and an invocation learns which tick
  it serves
- counter = `{ every: 'PT1H' }` is shorter and says as much; a calendar schedule needs its spaces encoded
- resolution = `rhx get cron://PT1H --output echo` (F102). the address is one iso duration, so it has no spaces to encode;
  ticks count from one fixed Monday [time] UTC, the same on every box

## .see also

- fulcrums F89, F90, F94, F95, F97, F99, F102 of `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`
