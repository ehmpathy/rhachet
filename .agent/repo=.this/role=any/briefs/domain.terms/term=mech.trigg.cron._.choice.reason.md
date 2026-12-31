# domain.term.choice.reason: cron

## .etymology

`cron` is the unix word for work on a clock, and every author already reads it that way. it names
the trigg: a schedule. `scheduler` stays with the os tools an invocation may not call, and `timer` with the os object that
wakes a cron, so one word never names two.

## .disputes

### dispute: `scheduler` as the name — raised 2026-11-30 — status: RESOLVED (cron)

- claim = a cron is a scheduler; call it that
- counter = `scheduler` already names the os tools an invocation may not call; two senses for one word
- resolution = `cron` is the mech; `scheduler` is the os tool. prose may say "a cron is a schedule",
  never name a field or file `scheduler`

### dispute: a supervisor's clock or an os timer — raised 2026-12-02 — status: RESOLVED (an os timer)

- claim = one rhachet supervisor per git common dir keeps every cron's timer, started by
  `rhx daemon set`
- counter = a long-lived process to crash, restart, and measure; a cron that stops whenever the
  supervisor does; and a runtime `set` no hook needs
- resolution = `rhx init` writes an os timer per cron, a peer of hooks in the default `--mechs`. each tick wakes
  one short `rhx` process; one invocation at a time is a lock on disk (F47). no verb sets or dels a cron at
  runtime

### dispute: a bash `run` or a skill — raised 2026-12-02 — status: RESOLVED (a skill)

- claim = a cron declares a `run: <bash>`
- counter = a cron is a trigg; the work is a skill, with its own budget and its own `--help`
- resolution = a cron's `invoke` is a skill and its params; its invocation is an invocation of that skill, under the
  skill's budget, save each key the cron sets for itself (F48, F89)

### dispute: a bare `every`, or a `source` — raised 2026-12-28 — status: RESOLVED (a `source`)

- claim = a hook and a sock each name what fires them, so a cron should too, by the same field
- counter = a source is a place events come from; a duration is not
- resolution = `source` is what fires a trigg, whatever its kind (F89). a cron's is
  `rhx get cron://PT1H --output echo`, the command that gets its ticks (F102)

### dispute: when a long duration ticks — raised 2026-12-29 — status: RESOLVED (from one fixed Monday)

- claim = a duration says how often, never when, so `P1W` could tick on any day
- counter = one agreed start fixes every tick
- resolution = ticks count from one fixed Monday [time] UTC, on every box (F102). `P1M` and `P1Y` are refused: they vary in
  length

### dispute: a sock with `every` in place of a cron — raised 2026-11-30 — status: RESOLVED (two mechs)

- claim = one mech set off by time and by event is simpler than two
- counter = two triggs in one mech merge two budgets and two strike counts; a flood of events
  would quarantine the poll
- resolution = a cron and a sock are two triggs, always, even for one skill; each is budgeted apart, and the skill's
  strikes are kept per trigg

### dispute: a poll as a sock — raised 2026-11-30 — status: RESOLVED (a poll is a cron)

- claim = a poll that waits on an outside service is a subscription
- counter = a poll is set off by the clock, not by an event
- resolution = a poll is a cron; a sock is set off only by an event set into its socket

### dispute: a role's own timer — raised 2026-11-30 — status: RESOLVED (forbidden)

- claim = a `while sleep` loop in a skill is simpler than a declared cron
- counter = it idles on cores, has no budget, outlives its clone, and stacks when slow
- resolution = a role builds no wait; a timer left at an invocation's exit is an orphan, killed and struck
  (`rule.forbid.mech.daemons`)

## .evidence

the vision of `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`: invariants `i005`,
`i006`; fulcrums F47, F48; `case=6` and `i026`, archived with the supervisor in the route's
`.archive/`.
