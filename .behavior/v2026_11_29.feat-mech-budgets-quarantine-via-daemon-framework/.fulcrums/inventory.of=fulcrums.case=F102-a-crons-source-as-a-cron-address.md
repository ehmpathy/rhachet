# F102 — a cron's source as a `cron://` address

- **fork**: how a cron says when. (a) `{ every: 'PT1H' }`; (b) `{ every }`, plus a form for a calendar schedule;
  (c) `rhx get cron://<duration or schedule> --output echo`, as a sock's source is
- **not a boolean.** a duration alone cannot answer "is it due": the answer rests on when it last ran, and two crons
  may share one duration. a boolean also reads as if rhachet polled. under (c), the command prints the latest
  **tick**, as an event:

  ```json
  { "exid": "2026-12-29T[time 2]", "kind": "tick", "body": null }
  ```

- **for (c)**
  - one form of `source` for a cron and a sock
  - `rhx get cron://PT1H` shows a human the last tick and the next
  - a run learns which tick it serves, so a daily digest knows its day
  - a missed tick can be replayed by hand, as a sock's event can
  - one slot takes a duration or a schedule
- **against (c)**
  - a schedule has spaces, `*`, and `/` in it; an address must encode or quote each one: `0 9 * * 1-5`
  - a schedule needs a time zone; a duration needs a fixed start, or two boxes tick apart
  - `{ every: 'PT1H' }` is shorter, and says as much
  - the skill must truly get the tick on stdin, or the source names a command that yields what no one reads
- **either way, a calendar form is owed.** "[time 1] on weekdays" is a real want (`git.pull.digest`), and no duration
  says it
- **taken**: (c), ruled (S126), with a duration only to start. rhachet starts the run, so it writes the tick to the
  run's stdin, as it does a sock's event
- **best-guessed within it**

  | point | guess | confidence |
  |---|---|---|
  | when a tick falls | on whole multiples of the duration, in utc, so every box agrees and `get` works it out from the clock alone | ruled (S132) |
  | multiples from when | one fixed start, a monday at midnight utc (1970-01-05). `PT1H` ticks on the hour, `P1D` at midnight, `P1W` each monday at midnight | the start of a week ruled (S137); monday 85%: `iso-time` counts it as day 1 |
  | `P2D`, `P2W`, `PT7H` | allowed. each ticks at its true distance from that start, so its day or hour shifts from one week to the next | 85% |
  | `get` with no `--output` | the last tick, the next tick, and each cron it wakes with its last outcome | ruled (S132) |
  | a month or a year (`P1M`) | refused: neither has a fixed length. it waits for the calendar form | 90% |
  | how the os keeps a duration its timer cannot say in one line (`PT7H`, `P2D`) | the blueprint's: a timer set again at each tick, or one at a finer step that checks if a tick is due | open |
  | `rhx set cron://…` | does not exist: only the clock makes a tick. to run one now, pipe `get` into the invoke | 90% |
  | flags in a `source` | `--output echo` alone; `--exid` is for a replay by hand | 90% |
  | `body` | `null`; the tick's time is its `exid` | 80% |

- **rework**: clean — no cron exists yet
- **confidence**: 95% for the address
- **where**: `RoleTrigg`; the cron catalog; `g006`; each cron sample
- **verdict**: ruled 2026-12-29 (S126, S132, S137); the rest of the table best-guessed
