# catalog.of=mech.kind=sock

a sock is a stream, kept at one local socket per tree. a sock trigg is an entry a role writes to run a skill on each
event set into it. a `filter` names the kinds of event it wants, or `null` for every one. any role's entries may read
one sock.

**what starts a run:** an event set into a copy of the sock. while the copy is live, its host binds the socket, checks
each event, and gives it to each entry whose filter matches. the copy's ledger records the event once, with a status per
entry, and each matched entry starts one run, with the event on stdin, under its own budget.
**who waits:** a sender, until its event is kept; never for the run.
**lifetime:** one run per event, or per up to n of them with `--limit <n>`. no process of the entry lives between runs.

## .the seam — rhachet routes, downstream feeds

rhachet is an adapter framework, never a dependency on the path of an upstream. it owns the socket,
the ledger, and the run; what feeds the socket is downstream's choice.

| rhachet owns | downstream owns |
|---|---|
| the socket: bind, mode 0600, findsert, removal | what sets events into it, and how |
| the event line, its checks, the filter, and each copy's ledger | the upstream: protocol, auth, signature, wire format, and each event's `kind` |
| one run per event and matched entry, under budget; retries; the event quarantine | the buffer, if any: a queue, or a watermark to catch up from |
| `rhx set sock://…` and `rhx get sock://…` | fan-out of one upstream to several trees; a relay across boxes |

how downstream feeds a sock, with worked publishers for github, sqs, slack, and a relay across
boxes: `howto.feed-a-sock._.md`.

## .consumption, never publication

a sock entry **consumes** a stream; it never publishes one, and it is blind to who does. every publisher
sits downstream of this seam, rhachet's own included:

- an **arbitrary stream**: any publisher's feed (a keeper's kept process, the phone, an sqs bridge)
- the **lifecycle streams**: the streams rhachet publishes about a clone or a mech. their
  publication is its own concern, declared in `../../define.clone.lifecycle.streams.md` and shipped
  apart from the mech framework

an entry treats both alike. its `source` gets events from a local socket, never from an upstream:
`rhx get sock://github.events --output echo` says where events arrive, not who sends them.

## .the declaration

in the role's build, under `triggs`:

```ts
triggs: {
  sock: [
    {
      // the command that gets its events, as the skill reads them
      source: 'rhx get sock://<source> --output echo [--limit <n>]',
      // required: a regex, matched whole over the event's kind; or null, for every event
      filter: {
        what: '<kind>',
      },
      // a skill of the role, and its params
      invoke: 'rhx <skill> [params]',
      // optional: the skill's run, for this entry only
      budget: {
        …
        // why a key above sits past the default
        reason: '<why>',
      },
    },
  ],
},
```

- **`source`** is a command a human can paste, to see the very events the skill reads. `--output echo` is
  required. rhachet takes the sock's name from it and never runs it. the name is specific: `github.events`, never
  `events`
- **`--limit <n>`** lets one run take up to n of the events that wait, oldest first, one per line. with none, a run
  takes one. a run never waits for more to arrive, so a lone event still runs at once. where a run of many is
  cancelled, each of its events is retried alone, so one bad event never costs the rest their tries
- **no other flag** may stand in a `source`: `--kind` is what `filter` is for, and `--for-tree` and `--for-clone`
  are decided by who carries the role (`.the install`)
- **no other key** exists: how large the event ledger grows, and how many events a minute it takes, are rhachet's
  own values, since any role's entries may read one sock (`.the ledger`)

a second reaction to the same sock is a second entry, with a `filter` of its own, not a branch inside one
skill. two entries alike in `source` and `invoke` are refused where authored: widen the `filter`. the role's generated
`mech.yml` lists every entry in full; a consumer's mod changes only its budget.

## .the install — a peer of hooks

an entry is installed as a hook is: declared by its role, registered by `rhx init`, and removed when
the role is. no verb sets or dels an entry at runtime; quarantine is its only brake.

| | hook | sock entry |
|---|---|---|
| declared in | the role's build | the role's build |
| registered by | `rhx init`, into each actor's `hooks.dispatch.manifest` | `rhx init`, into each actor's `mech.manifest` |
| run by | the brain-cli, when its event fires | its host, when an event is set |

a copy of a sock exists, with every entry that reads it, for each place an actor that carries a role of one lives:

| copy | host | from | binds, relative to the gitroot |
|---|---|---|---|
| the tree's | an os socket unit (F47); bound from install to removal, with or without a clone live | the repo actor's `mech.manifest`, at `rhx init` | `.agent/.socks/<source>.sock` |
| a clone's | the clone's own process; bound from spawn to exit | its actor's `mech.manifest` | `.agent/.actors/<actor>/clones/serial=<serial>/.socks/<source>.sock` |

each wake of the tree's copy is one short `rhx` run, on the bun fast path; the clone's copy is
served inside the clone's process.

- `.socks/` sits in dirs rhachet owns inside `.agent/`. rhachet findserts and gitignores them; roles
  never write there
- a sock is one stream per tree, shared by every role: one socket per source name, and no per-role socket. each
  event's shape is the publisher's, and each entry reads the shape its role expects
- the path is real: no name is looked up, no path hashed. rhachet binds and connects through the
  socket's dir, so a deep path never meets the unix socket path cap
- the path is no contract: a sender addresses a sock as `sock://<source>`, never by path.
  `rhx roles triggs socks get` prints each copy's path, for a raw client

## .the address

```bash
rhx set sock://<source> [--for-tree <dir>] [--for-clone @:<clone>] --what @stdin
```

| part | names | absent → |
|---|---|---|
| `sock://<source>` | the sock, by its specific name: `github.events` | required |
| `--for-tree` | the tree: a dir, relative or absolute | the gitroot of the cwd |
| `--for-clone` | the clone whose copy: `@:<clone>` | the tree's copy |

- short for `rhx roles triggs socks event set --into-sock <source>`, and `rhx get sock://…` for `… event get --from-sock
  <source>`, flag for flag
- a copy that does not exist (no live actor carries a role that reads it there) is refused, exit 2, with the
  copies that do
- rhachet knows no convention for where trees live on a box and keeps no registry: `--for-tree` is
  a dir the sender brings
- an address never leaves its box: a unix socket is local by nature

## .tree or clone — the split

a clone's copy is addressed to **a recipient**; the tree's copy is about **a subject**.

the test: **who must still care about this event once a clone exits?**

- only that clone → **`--for-clone`**. the event means naught without its recipient, so a set into
  a clone gone is refused, as it should be
- the tree (the repo, the branch, the service it deploys) → **the tree's copy**. the event must be
  kept with no clone live; its run decides which clone, if any, acts, and passes the event on

why a tree's copy, not clone copies alone:

1. **an event with no clone live.** a review lands overnight; an alarm fires while every clone is
   down. a clone's copy would refuse it; the tree's copy keeps it, and its run may wake a clone, open
   an issue, or record it
2. **a publisher that knows no clone.** github knows "pr 42 on branch x", never `@:sub3`. with clone
   copies alone, every feeder would carry rhachet's clone domain to pick a socket. the tree's copy
   keeps feeders plain: one stable address, and the route decided once, inside the frame
3. **a feeder that deletes on `kept`.** it needs an endpoint that outlives a clone

the two compose: a feeder sets into the tree's copy; the tree's run sets into a clone's copy.

| use | copy | who carries the role |
|---|---|---|
| a text from one clone to another | the recipient clone's | every clone that may be texted |
| a subordinate gone idle | the director's | the director; the run wakes the subordinate with its next task |
| github events | the tree's | the repo actor; the run routes to the clone that drives the branch |
| slack events | the tree's | the repo actor; one feeder per box fans out to each interested tree |
| aws alarms | the tree's | the repo actor |
| sqs events | the tree's | the repo actor; the feeder deletes each message once it reads `kept` |

a grove copy (one socket per box) has no owner yet: no actor is box-wide (F43). a feed
across boxes is a relay a role builds (`howto.feed-a-sock.example=across-groves.md`).

## .the event line

one json object per line:

```json
{ "exid": "<unique within the sock>", "kind": "<a label>", "body": "<opaque>" }
```

- `exid`: required. `set` is idempotent: an `exid` already in the ledger replies `repeat`, exit 0 (F54)
- `kind`: the label a filter reads, set by the sender. required where any entry on the sock filters;
  else optional
- `body`: required, opaque. rhachet never parses it
- the reply is one line:

  | reply | exit | means |
  |---|---|---|
  | `{ "kept": "<exid>" }` | 0 | in the ledger, on disk, once, with a status for each entry it matched |
  | `{ "repeat": "<exid>" }` | 0 | already there |
  | `{ "filtered": "<exid>" }` | 0 | no entry wants this kind; no record, no run |
  | `{ "refused": "<reason>" }` | 2 | fix it first |

  a feeder that drains a queue may delete the message on any exit 0

```bash
echo '{"exid":"gh:7f3e","kind":"review","body":{"pr":42}}' | rhx set sock://github.events --what @stdin
# → {"kept":"gh:7f3e"}
```

## .the ledger

every copy of a sock records each event it keeps in its own ledger, once, with a status per entry. one record serves
three needs:

- **dedupe**: `set` checks the `exid` against it
- **status**: `rhx get sock://<source> --exid <exid>` → per entry that matched it,
  `{ exid, status, keptAt, runs }`, status `kept | ran | failed | quarantined`; an `exid` never kept →
  `absent`, exit 0
- **history**: `rhx get sock://<source>` lists the latest per entry, newest first. three outputs: `tree`, the
  default; `json`; and `echo`, each event as a skill reads it, once, oldest first

`--for-tree` and `--for-clone` select the copy, as on `set`.

- the ledger sits beside its socket, `<source>.ledger/`: one per copy, gitignored, mode 0600, never off the box
- the ledger serves two needs, and evicts by which one an event serves:

  | an event that is… | serves | evicted |
  |---|---|---|
  | kept, not yet run (owed a run or a retry) | reliability | never |
  | done: ran, or moved to the event quarantine | observability | past either threshold, oldest first: `'MiB 10'` or `'P30D'` per copy, rhachet's own values, the same for every sock |

- a ledger at its byte cap with no done event to evict refuses the next `set`, exit 2, `ledger full
  of unrun events`, with the copy named; the sender keeps its event and retries (F55)
- the dedupe reaches back only as far as the ledger: an `exid` evicted and then redelivered runs again, so a
  skill whose act must never repeat checks for itself
- a body may carry private content (a message, a comment): it stays local, behind mode 0600, and
  leaves only through `get`, to a caller with access to the tree

## .the checks, before each run

rhachet checks that an event line is sound, and reads its `kind` for a filter; it never reads its body.
an event a run ignores is still a run, and in the ledger.

1. **well-formed**: one json object with an `exid` and a `body`, and a `kind` where an entry on the sock
   filters; else refused
2. **new**: an `exid` already in the ledger replies `repeat`, exit 0, and starts no run; a redelivery
   never runs twice
3. **small**: an event over rhachet's byte cap for one event is refused
4. **within rate**: arrivals past `'EVENT/min 120'` per copy, rhachet's own value, are refused and recorded; a flood
   strikes no one
5. **inert**: the event line reaches the run on stdin only; never in argv, env, or a shell string

## .the rules

- one sock, one socket per tree. an event runs each entry on its sock that matches it, and no other;
  rhachet never carries an event to another sock or copy
- a filter matches a `kind` whole: `review` never matches `review.dismissed`; `review|check` matches both
- each matched entry answers alone: its own run, retries, and strikes. a skill quarantined on this sock is skipped for
  its entries, and named in the reply; some skipped → the event is kept for the rest; all of them skipped → the event is
  refused, exit 2
- one that cannot keep the event (over rate, ledger full) → the set is refused; a retry reads `repeat`
  where it was kept, so it runs once
- a sock's `source` is never a clock
- one run at a time per entry, oldest event first: a lock on disk orders the runs, since the os may
  accept two connections at once
- the run learns which copy it serves from its env (`RHX_SOCK_FOR`: `tree`, or the clone's address)
- an event whose run is cancelled is retried, to 3 tries in all, then moves to the event
  quarantine, and the clone it was meant for is told. a cancel that a retry follows is `struck: 0`; the event's last
  try strikes once. so an event that always fails costs its skill one strike
- the retry rides the next event set into that copy, or the next `rhx init` or boot: either drains every unrun event,
  oldest first, under the entry's lock. no timer sweeps; an owed retry waits, visible as `kept` (F51), and never waits
  on an event that may not come
- a new entry sees new events only. an entry that is removed drops the runs it is owed, and the drop is recorded
- a strike in a clone's own copy counts for that clone alone: one clone's poison stops that clone's copy,
  never a peer's. the budget declaration is shared. a quarantine whose marker says `clone=all` covers every copy in its worktree
- a clone that exits with events kept but not yet run: each moves to the event quarantine, marked in the
  ledger `recipient gone`, never retried (F42)
- a clone's copy binds no socket once its clone exits: a set is refused, exit 2, with the reason
  named. the tree's copy is bound from install to removal
- a box with no systemd user manager (a container, ci) gets no tree copy: `rhx init` skips
  socks with the reason and fix named, exit 0, with or without `--mechs socks` (`rule.forbid.blocks-on-enrollment`);
  clone copies still bind in the clone's process
- no sock binds a network port
- the role keeps no listener of its own: one left at a run's exit is ended as an orphan, save a keeper's kept process
- a run may call a keeper, or talk to its kept process, as any run may. a keeper may feed a sock; that is its usual work
  as a publisher

## .example

```ts
// the role's build
triggs: {
  sock: [
    {
      source: 'rhx get sock://phone.text --output echo',
      filter: null,
      invoke: 'rhx phone.text.deliver',
      budget: {
        time: {
          wall: 'PT5S',
        },
      },
    },
    // two entries on one sock, each for its own kind
    {
      source: 'rhx get sock://github.events --output echo',
      filter: {
        what: 'review',
      },
      invoke: 'rhx git.pull.on-event --kind review',
    },
    {
      source: 'rhx get sock://github.events --output echo',
      filter: {
        what: 'check',
      },
      invoke: 'rhx git.pull.on-event --kind check',
    },
  ],
},
```

```yaml
# the role's mech.yml — generated
triggs:
  sock:
    - source: rhx get sock://phone.text --output echo
      filter: null
      invoke: rhx phone.text.deliver
      budget:
        time:
          wall: 'PT5S'
    - source: rhx get sock://github.events --output echo
      filter:
        what: review
      invoke: rhx git.pull.on-event --kind review
    - source: rhx get sock://github.events --output echo
      filter:
        what: check
      invoke: rhx git.pull.on-event --kind check
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md` · how to feed one: `howto.feed-a-sock._.md` · constraints: the
vision's `subdomain=roles.mech.triggs.socks` entries
