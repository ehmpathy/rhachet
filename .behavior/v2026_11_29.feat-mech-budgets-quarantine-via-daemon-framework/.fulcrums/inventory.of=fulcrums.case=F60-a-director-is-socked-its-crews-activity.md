# F60 — a director is socked its crew's activity

- **fork**: how a director learns a crew clone went idle or got blocked. (a) a cron in the
  director's role polls each clone's transcript mtime every minute; (b) the watched clone's own
  roles publish activity (a hook per turn); (c) rhachet's clone process, which already owns the
  brain-cli's pty and socket, publishes clone facts, and a supervisor role's sock subscribes to them
- **taken**: (c). the watched clone's roles know naught of the watch (S84). the facts are full,
  never thin: `CloneTurnEndedEvent`, `CloneInputAwaitedEvent` (a permission prompt or a modal, the
  sharpest sign of a blocker), `CloneQuietEvent { quietFor }`. the supervisor role declares a sock
  (`crew.activity`), installed by `rhx init`; its one socket is the os's, and the facts are set into it for the director
  (`--for-clone`, F121); each wakes one short run of its skill, under its budget, which decides the alert
- **no stampede** (S85): a director with 30 crews pays per transition, never per crew per minute
  - facts are edges, never levels: `CloneQuietEvent` fires once per quiet stretch, at its
    threshold, and not again until a turn ends; `CloneInputAwaitedEvent` once per prompt. 30 crews
    at work emit no quiet fact at all
  - a subscription names the facts it wants: a crew-idle watch takes `quiet` and `awaited`, never
    each `turn.ended`
  - one run at a time per entry and per recipient; facts that arrive while a run lives wait in the event ledger,
    and the next run takes the whole backlog as one batch. runs never exceed one in flight, and
    their count never exceeds the count of facts (90%)
- **via exchange cursors** (`beav/feat-intake-cursors-v2`, its `1.vision.yield.md`): the watch is
  that route's cursor, extended across clones
  - the source: the crew clone's own process watches its one transcript (inotify), zero cost while
    idle, one read per growth for every cursor on it (that route's `F21`, `[i011]`)
  - the sink: only a stream a subscriber named; here `crew.activity`, set for the director clone. no broadcast; with no subscriber, no event leaves the crew clone
  - turn activity is a cursor over the exchange (its `kinds`, its `threshold` of size or time), never
    a new fact class; the transcript is the queue, so a late or quarantined director catches up from
    its cursor's position, and the per-clone event ledger guessed below retires
  - two facts the transcript lacks stay with the clone process, through the same cursor path:
    `quiet` (an absence: the cursor's quiet threshold, F61) and `awaited` (a prompt or a modal,
    seen on the pty); death is `gone`, an exit event from outside the process (F61)
  - new beyond that route: a cursor registered by another clone (the director) on the crew clone,
    which feeds the director's stream; the crew's roles know naught. its file lives in the crew's
    clone dir, written through rhachet's clone host, never by the director's hand
  - shared open verdict: that route's F30 (may rhachet core sit upstream of a sock, under mech
    `[i019]`). this use case rests on the same answer; rule them together
- **refined by F62**: the facts split into three streams a director requests apart (exchange,
  liveness, idleness); `awaited` and `gone` ride the liveness stream, `quiet` is the idleness stream
- **sub-guesses**:
  - a subscription (which clones, which facts, which quiet threshold) is data, never a trigger:
    the sock still installs with its role, so F48 stands. form, e.g. `rhx roles triggs socks watch set
    --into crew.activity --from @:crewA --facts quiet,awaited --quiet 10m` (85%)
  - who may watch whom reuses the phone's reach rule: a clone of this tree, or a contact (75%)
  - the quiet timer and the transcript watch both run in the watched clone's own process, already
    live; no cron and no poll remain (80%)
  - ~~facts with no live subscriber land in a per-clone event ledger~~ — retired: the transcript
    is the queue, the cursor's position is the catch-up point
  - a run that takes a batch amends the sock contract (`frame.sock.framed`: one event, one run):
    a sock's `source` may say `--limit <n>`, its skill then reads every fact the run took (F99)
  - a watched clone whose process dies emits no further fact; the `CloneGoneEvent` comes from an
    observer outside it (F61)
- **rework**: clean — no caller is built; the view's second use case and the dimensions table
  change once this is ruled
- **confidence**: 75% — the direction is the wisher's; the subscription form, the batch flag, and
  the death fact are best guesses
- **where**: the timeline view (use case 2); the sock catalog; `1.vision.experience.dimensions.md`;
  `define.clone-reach-states` (the DEAD case)
- **scope (S97)**: this route keeps only the consumption half: facts arrive as edges, one run in
  flight per entry and recipient, a backlog taken in one run (`--limit <n>`, F99). the publication half (a
  cursor across clones, its subscription, its event shape) moved to
  `.dream/v2026_12_10.reseed.cursor-stream.md` and `define.clone.lifecycle.streams.md`
- **verdict**: open — direction from the wisher 2026-12-10; the shape awaits a verdict
