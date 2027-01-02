# define.clone.lifecycle.streams

> **`clone.lifecycle.stream` is what rhachet core publishes about a clone: its exchange, its
> liveness, its idleness, and the quarantines its runs cause.** this brief declares their
> publication only; their consumption is a sock's, declared apart
> (`behavior/domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md`).

| stream | says | family | source | emits |
|---|---|---|---|---|
| **exchange** | what the clone does | cursor | the transcript's growth, read once by the clone's own process | a batch of exchanges, cut by size or age |
| **liveness** | whether the clone is alive and can hear | breach (an edge) | the reach transitions (`define.clone-reach-states`): LIVE → DEAF on a prompt or a modal, DEAF → LIVE, → DEAD on the exit | one event per transition |
| **idleness** | whether the clone has gone still | breach (a deadline) | a quiet window over the transcript's growth | one event per still stretch, re-armed by the next growth |
| **quarantine** | the clone hit a quarantine: its run wrote one (the third strike), or was refused by one | breach (an edge) | the clone's own run, at the strike that writes the marker and at each refusal | one event per write, one per refusal |

every other stream is an **arbitrary stream**: a keeper's process, the phone, an sqs bridge, or a clone's own
skill. a clone may publish arbitrary streams of its own (a watcher it entools, an event its skill
emits), so only the `lifecycle` segment marks what rhachet core publishes.

a **breach** is an expectation broken: a clone that should hear, a clone that should progress, a
mech that should run.

## .the families

| family | drives each event | members | ships in |
|---|---|---|---|
| **cursor stream** | a cursor over growth | exchange | `beav/feat-intake-cursors-v2` (`.dream/v2026_12_10.reseed.cursor-stream.md`) |
| **breach stream** | an expectation broken | liveness · idleness · quarantine | `ehmpathy/rhachet#931` (`.dream/v2026_12_10.todo.breach-stream.md`) |

## .the laws

- **each is requested apart.** a subscriber takes only the streams it names
- **edges, never levels.** no stream heartbeats; a stream says naught while naught changes
- **no subscriber, no event.** rhachet keeps no global stream and no broadcast; each event is set into
  the stream's one sock, for the clone a subscription names (`--for-clone @:<clone>`); the tree has one socket and one ledger
  per stream, for clones too
- **one watch per clone.** every stream on a clone reads the same growth, once; with no
  subscription, no watch runs
- **death is seen from outside.** a dead process streams naught, so its → DEAD edge comes from an
  observer outside it; a timer inside it would die with it
- **a quarantine event is a hit, and a hit comes out of a clone.** the clone whose run writes the
  marker emits one; each clone whose run is refused by it emits one per refusal. so the stream says
  how often each quarantine is hit, and by which clones. the event names the mech; the subscriber
  filters by role or mech if it wants. the del of a marker is a lift, not a hit: it is no
  member
- **severity is the subscriber's to grade, from raw hits.** one clone that hits a quarantine once
  and fifty clones that hit it every 5 seconds are different grades of the same fact. the stream
  carries every hit, never a pre-graded summary, so a supervisor triages by breadth (how many
  distinct clones) and rate (hits per window). a sock whose source says `--limit 1000` takes a burst as one run, so a storm
  costs the supervisor one wake
- **the publisher adds no waker.** every event lands in a sock, so its run is a mech run under that
  sock's budget
- **the split of concerns.** rhachet owns the mechanism of each stream; the subscriber picks the
  values (which clone, which streams, which window); the sink's role decides what an event means

## .open

- a cron tick or a sock run for the tree is woken by the os, with no clone behind it. best guess: its
  quarantine event comes out of the repo actor's clone for that tree (`actor.via.repo=ambient`)
- a budget strike short of quarantine as its own breach event (best guess: not a member)
- subscription commands, event shapes, and the death observer stay best guesses until each
  behavior lands

## .the test

> **which fact do you need: what it did, whether it can hear, whether it stopped, or whether its
> mechs still run?**

one fact, one stream. a need that seems to want two (a blocked crew that then goes still) is two
subscriptions into one sink.

| when… | then… |
|---|---|
| you would poll a transcript's mtime to see if a clone works | the idleness stream |
| you would probe a clone to see if it lives | the liveness stream |
| you would read a transcript to summarize what a clone did | the exchange stream, cut in batches |
| you would add a heartbeat so a watcher can tell alive from still | liveness and idleness already split them |
| you would read the quarantine marker dir on a cadence, or count refusals in the ledger | the quarantine stream |

## .see also

- `define.clone-reach-states` — the LIVE · DEAF · DEAD the liveness stream rides
- `behavior/domain=roles.mech.triggs/rule.forbid.mech.pollers.md` — subscribe to a stream, never poll for
  what it says
- `behavior/domain=roles.mech/catalog.of=mech._.md` — the mech, and an index of its briefs
- `behavior/domain=roles.mech.budget/define.strike-and-quarantine.md` — its strikes, and its quarantine
- `catalog.of=actor-clone-design._.md` — the identity frame of a clone
