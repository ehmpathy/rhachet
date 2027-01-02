# F62 — three clone streams: exchange, liveness, idleness

- **the names**: the wisher's (S89). the rest of this entry is best-guessed
- **the streams**:

  | stream | what it says | source | event |
  |---|---|---|---|
  | exchange | what the clone does | the transcript's growth, read once by the clone's own process | `CloneExchangesEvent { clone, exchanges: [{ kind, at, text }], range }`, cut by size or age |
  | liveness | whether the clone is alive and can hear | the reach transitions: LIVE → DEAF (a prompt or a modal on the pty), DEAF → LIVE, → DEAD (the exit, seen from outside the process) | `CloneReachChangedEvent { clone, reach: { before, after }, cause }`, one per transition |
  | idleness | whether the clone has gone still | a deadline over the exchange stream's growth, in the clone's own process | `CloneIdledEvent { clone, idleFor, lastExchangeAt }`, once per still stretch |

- **why liveness rides the reach**: `define.clone-reach-states` already names LIVE, DEAF, DEAD; a
  clone parked on a permission prompt is DEAF. the liveness stream is the edges of a status the
  repo already defines, never a new one (90%)
- **the subscription**: one noun, one kind per stream (70%):
  ```bash
  rhx clone stream set --on @:crewA --of exchange --into crew.digest   --kinds said,brain --every 20 --or 30m
  rhx clone stream set --on @:crewA --of liveness --into crew.activity --to DEAF,DEAD
  rhx clone stream set --on @:crewA --of idleness --into crew.activity --after 10m
  rhx clone stream get --on @:crewA
  rhx clone stream del --on @:crewA --stream <uuid>
  ```
  - `--into` names a sock; `--for-clone` names whom the event is for, the caller by default (F121)
  - who may subscribe to whom: the phone's reach rule, a clone of this tree or a contact (75%)
  - the subscription file lives in the watched clone's dir, written only through rhachet's clone host
- **independence**: each stream is requested apart. one watch per clone serves all three: the
  transcript is read once if any exchange or idleness subscription exists; with none, no watch runs
- **edges, never levels**: liveness emits per transition, idleness once per still stretch; neither
  heartbeats
- **death**: the → DEAD edge comes from an observer outside the process (F61: a systemd unit bound
  to the clone's scope, 60%); a reboot is caught at the subscriber's spawn, by a reach check per
  subscription
- **ownership**: rhachet owns the three streams (mechanism); the subscriber picks the values; the
  sink's role decides what each event means
- **which behavior ships which** (S90):
  - this branch: the mech framework, socks among it (the sink of every stream)
  - the cursor behavior (`beav/feat-intake-cursors-v2`): the exchange stream
  - a new follow-up behavior, dispatched next: the liveness and idleness streams
    (`.dream/v2026_12_10.todo.breach-stream.md`)
  - order: liveness needs no transcript (the pty and the exit observer) and may ship first;
    idleness resets on transcript growth, so it reuses the cursor behavior's one watch, never a
    second (`subscription.read-per-consumer`)
  - every stream waits on the verdict: may rhachet core publish into a sock (the cursor route's
    F30, our `[i019]`)
- **supersedes**: F61's "a `quiet` threshold on the cursor" (idleness is its own stream now); F60's
  kinds `awaited`, `quiet`, `gone` (they move to the liveness and idleness streams)
- **rework**: clean — no caller is built
- **confidence**: 75% — the names are settled; the command shape, the event names, and the death
  observer are best guesses
- **where**: `define.clone.lifecycle.streams`; `rule.forbid.mech.pollers`; the timeline view, use case 2;
  F60, F61
- **scope (S97)**: out of this route. publication of the clone lifecycle streams is the follow-ups'
  concern (`define.clone.lifecycle.streams.md`; `.dream/v2026_12_10.reseed.cursor-stream.md`;
  `.dream/v2026_12_10.todo.breach-stream.md`, `ehmpathy/rhachet#931`). kept here as the record of
  the decision; this route builds naught from it
- **verdict**: names ruled by the wisher (2026-12-10); the shapes are open
