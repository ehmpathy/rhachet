# g006 — a cron runs its skill once per tick, one run at a time

## .promise

- a cron is declared in its role's build by a `source` and an `invoke`, with an optional `budget`. the
  role's generated `mech.yml` lists it under `triggs.cron`, and `rhx init` installs it
- its `source` is `rhx get cron://<IsoDuration> --output echo`, whole. what that command prints is what the skill reads
  on stdin: `{"exid":"2026-12-29T[time 2]","kind":"tick","body":null}`, where the `exid` is the tick's own instant
- ticks are counted from one fixed Monday, [time 1] UTC, the same for every cron, role, and box, each one duration after
  the last. so every box ticks at the same instants, and `PT5H` ticks at the same instants in every doc. `PT20M`, `PT3H`, `P1D`, and `P1W` are durations it takes; `P1M` and `P1Y` are refused, since
  their length varies
- each tick runs the skill once, under its budget. two runs of one cron never take place at once; a tick that finds a
  run alive is skipped (`[i011]`)
- a box asleep across ticks runs once at wake, with the latest tick, never once per missed tick (F67)

## .exclusions

- the tick jitter, and the os unit's own name and layout
- how long after wake the catch-up run starts
- a tick at a set hour in a timezone other than utc: owed, once a role needs one (F102)

## .proof

`case=6`, `case=14`, and `case=7` as acceptance tests: a cron runs one tick at a time and records a skip; its run
reads the line its `source` prints; a box asleep across ticks runs once at wake
