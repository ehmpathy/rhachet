# F61 — idleness is a quiet threshold on the cursor, plus an exit event

- **fork**: where the deadline (the absence primitive) lives, and whose it is. (a) a rhachet timer
  hosted outside the watched clone (the subscriber's process, or a systemd timer per subscription),
  which sees idle and dead as one absence; (b) a `quiet` threshold on the ExchangeCursor, inside the
  watched clone's process, paired with an exit event emitted from outside; (c) a role=supervisor
  primitive: a keep in the supervisor role that runs the timers itself
- **taken**: (b)
  - the only reason to host the timer outside the watched clone was death. death is no absence the
    timer must infer: the kernel ends the process, and an observer outside sees the exit as an
    event. split the two, and the timer may sit beside the cursor
  - quiet: the cursor already reads each growth, so the reset costs one timer call on a read paid
    anyway; on fire it emits `CloneQuietEvent { quietFor }` once into the cursor's sink, then stays
    silent until the next growth (an edge)
  - gone: an observer outside the clone's process sees its exit and emits `CloneGoneEvent` into
    every sink a cursor on that clone names (best guess: systemd, which runs each clone as a user
    unit; the box is ubuntu, so systemd is always there) (60%)
  - provisioned per cursor: the subscriber sets the window with the kinds, e.g.
    `rhx clone cursor set --on @:crewA --into crew.activity --kinds awaited --quiet 10m` (75%)
  - the director receives `quiet`, `gone`, and `awaited` in its copy of `crew.activity`, the sink
    the cursor feeds
  - level: rhachet owns the cursor, its quiet threshold, and the exit event (mechanism); the
    supervisor role owns the sock, the subscription values, and the alert policy. a role cannot
    host it: a run may not call an os scheduler, and a keep of timers would be a hand-built wait
    (`rule.forbid.mech.daemons`)
- **why not (a)**: a timer per subscription outside the source costs a unit or a live host per
  watch, and still needs `lastSeenAt` from the cursor; it buys death detection, which the exit event
  gives for free
- **why not (c)**: the same absence recurs well past supervision (a stale pull, a silent queue, an
  unanswered text); a role-level timer would be rebuilt per role
- **rework**: clean — no caller is built; the cursor's threshold set grows by one key
- **confidence**: 70% — the split is sound; the exit observer (systemd unit per clone) and a clone
  whose host process lives but wedges (no reset, no exit) are the soft spots
- **where**: `rule.forbid.mech.antipattern=deadline.selfhosted.md`; `catalog.of=antipattern._.md`; the timeline view use
  case 2; the cursor route's threshold (`beav/feat-intake-cursors-v2`); `define.clone-reach-states`
- **superseded in part by F62**: idleness is its own stream, not a threshold on the cursor; the
  exit observer stands, as the → DEAD edge of the liveness stream
- **scope (S97)**: out of this route, and superseded in part by F62. the idleness deadline is the
  breach-stream behavior's (`ehmpathy/rhachet#931`); this route builds naught from it
- **verdict**: open — the ExchangeCursor as a rhachet primitive is the wisher's (2026-12-10); the
  deadline's level awaits a verdict
