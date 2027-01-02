# catalog.of=mech.kind=sock

a sock is a stream, kept at one local socket per tree. a sock trigg is what a role writes to run a skill on each event
set into it. a `filter` names the kinds of event it wants, or `null` for every one. any role's triggs may read one sock.

**what starts an invocation:** an event set into the sock. the os binds the socket, and each event wakes one short `rhx` process. it
checks the event, keeps it in the stream's ledger once, with a status per trigg, and starts one invocation for each trigg whose
filter matches, with the event on stdin, under that trigg's own budget.
**who waits:** a sender, until its event is kept; never for the invocation.
**lifetime:** one invocation per event, or per up to n of them with `--limit <n>`. no process of the trigg lives between invocations.

## .the declaration

- `source`: `rhx get sock://<source> --output echo [--limit <n>]`, a command a human can paste to see the very events the
  skill reads. `--output echo` is required. rhachet takes the sock's name from it and never runs it. the name is specific:
  `github.events`, never `events`
- `filter`: required. a regex matched whole over the event's `kind`, or `null` for every event
- `invoke`: one `rhx` call of a skill of the role, and its params
- `budget`: optional, for this trigg only
- `--limit <n>` lets one invocation take up to n of the events that wait, oldest first, one per line. with none, an invocation takes one. an
  invocation never waits for more to arrive, so a lone event still runs at once. where an invocation of many goes wrong, by a cancel or by its
  own exit, no key it broke strikes, and its events go on in invocations a tenth as large, till the bad one is alone. so one bad
  event of 1,000 is found by 31 invocations and costs itself alone, and a skill may see a good one a few times. where every part of a split
  fails, no one event is at fault: the split stops, each event in it spends one try, and the next wake begins with a full batch. where
  they are at their last try, one branch alone goes on, down to the oldest ten: those read `failed`, and the rest stay `kept` (`howto.feed-a-sock._.md`, `.many events per invocation`)
- no other flag may stand in a `source`: `--kind` is what `filter` is for, and who an event is for is set by its sender
  (`.the address`)
- no other key exists: how large the ledger grows, and how many events a minute it takes, are rhachet's own values, since
  any role's triggs may read one sock
- a second reaction to the same sock is a second trigg, with a `filter` of its own, not a branch inside one skill. two
  triggs alike in `source` and `invoke` are refused where authored: widen the `filter`
- the role's generated `mech.yml` lists every trigg in full; a mod changes only its budget
  (`../domain=roles.mech.budget/define.mech-yml-layers.md`)

## .when to choose it

a sock is for events from outside the invocation: a webhook, a queue, a text from a clone. who feeds it is downstream's choice
(`howto.feed-a-sock._.md`). a sock earns its place only for events from outside rhachet's own mechs: two of them, a hook and
a cron, call a skill directly (`../domain=roles.mech.triggs/howto.debounce-a-skill.md`). a loop that asks an upstream for
change is a poller, and a sock on its stream replaces it (`../domain=roles.mech.triggs/rule.forbid.mech.pollers.md`).

## .the rules

- one stream is one socket and one ledger per tree, shared by every role and every clone. an event runs each trigg on its
  sock that matches it, and no other; rhachet never carries an event to another sock
- a filter matches a `kind` whole: `review` never matches `review.dismissed`; `review|check` matches both
- each matched trigg answers alone: its own invocation, retries, and strikes. a skill quarantined on this sock is skipped for its
  triggs, and named in the reply; some skipped → the event is kept for the rest; all of them skipped → the event is
  refused, exit 2
- one that cannot keep the event (over rate, ledger full) → the set is refused; a retry reads `repeat` where it was kept, so
  it runs once
- a sock's `source` is never a clock
- one invocation at a time per trigg and per recipient, oldest event first: a lock on disk orders the invocations, since the os may accept
  two connections at once
- the invocation learns whom it serves from its env (`RHACHET_SOCK_FOR`: `tree`, or the clone's address)
- an event whose invocation is cancelled is retried, to 3 tries in all, then reads `failed`, and the clone it was
  meant for is told. a cancel that a retry follows strikes no one; the event's last try strikes once. so an event that
  always fails costs its skill one strike
- an invocation that ends by itself: exit 0 is `served`; exit 2 is `failed`, not retried, and told; any other exit is retried, to 3 tries
  in all. none of these strikes
- the retry rides the next event set into that sock, `rhx init`, enroll, or `quarantine del`, whichever is first: each drains every unrun event, oldest
  first, under the trigg's lock. an init, an enroll, a `quarantine del`, or an `--again` that finds an invocation at work there is never lost: the wake at work looks once
  more at each event still owed before it ends. no timer sweeps; an owed retry waits, visible as `kept`. on a busy stream three tries may pass in seconds
- one still `kept` 10 minutes after it was set, and that no wake is at, is named at the stop, whatever it waits for: one line per sock and skill, with how
  many, why, the command that prints what the last invocation wrote, where one ran, and `rhx init` to have them served now, after a bad try only once
  its cause is cured. it is told once a turn, however many wait by the next stop. not where its skill is quarantined: that is told, and its `quarantine del` serves them
- an invocation with no `time.wall` that is alive past 10 minutes, with events that wait behind it, is named at each turn's stop: since when, how many wait, and the
  cure: a `time.wall` for its skill, then `rhx init`, which gives that invocation the wall too: it ends with all it started as that runs out, at a time the init says. no strike, and its event spends no
  try. `rhx get sock://<source>` shows an invocation that is alive
- an event that finds its skill or its role full stays `kept`, with no process alive for it. as an invocation there ends, the event is asked again, and runs where there
  is room. a place that frees wakes those that wait for room, and no event that had a bad try: that one waits for the next event, init, enroll, or `del`. direct calls of the skill count apart, so they never keep an event from it. no try is used up. nor is one where a ctrl-c, or its role's sum that its peers filled, cut its invocation short. an invocation that itself had more
  than half of what the sum allows does spend a try, and at the third its event reads `failed`, `role-spent`, with no strike
- triggs are served side by side: one whose skill is full never delays another's invocation on the same event
- an event kept before its skill was quarantined waits as `kept`, and the `quarantine del` serves it
- what the skill prints is in the user's own systemd journal. `rhx get sock://<source>` shows how the last invocation of each trigg ended, and the
  command that prints what it wrote, `rhx roles mech ledger --invocation <invocation>`. one skill that prints without end can hide another's words there for some 30 seconds
- a new trigg sees new events only. where a trigg goes, with its role, each event still owed to it reads `failed`, `trigg-gone`, and is told: none is
  run, and none is dropped. one that an invocation is at just then stays `kept` till that invocation ends: `served` by an exit 0, else `failed`, and told then. `--again` gives it to each trigg that fits it now, a role that is back or another that reads it; where none does, exit 2.
  an init, or the exit of its last carrier, finds that a trigg is gone, never a wake: a role that can't be read for a moment, as in a package upgrade, keeps
  its events `kept`
- **an event for a trigg that isn't in view is kept for it, and judged later.** a typo in one role's `mech.yml`, or a rebase on a commit from before its trigg, costs a peer on that sock naught: the reply is `kept`,
  the peer runs at once, and the other has the event once it is back in view, where it fits. where it doesn't, the event is let go. it spends no try meanwhile. for a trigg that was never installed naught is kept
- a trigg that is declared and not installed is named at each turn's stop, with `rhx init` as the fix, where this box can wake a sock
- a trigg whose call was edited is the same trigg: its next wake runs the call as it is now, for each event that waited too, and no init is asked for. one whose filter was edited needs an init, and what comes till then is `kept`, and judged after it. where a line stands in its file never matters:
  of two triggs of one skill on one sock, each serves its own events alone
- a strike on an event for a clone counts for that clone alone: one clone's poison stops that clone's invocations, never a peer's. a
  strike on an event for the tree counts for the tree. a quarantine whose marker says `clone=all` covers every clone in its
  worktree
- a kept event whose clone exits before its invocation: `failed` at the next wake or at that exit, `no-recipient`, never retried, though that clone was the last to read the sock. only a `del` settles it
- what a rebase or a checkout has out of sight, a trigg, its `mech.yml`, or the whole dir of a role of this repo's own, keeps its events, old and new, till the checkout is back. past 10 minutes the stop says so, with both ways out:
  leave it, or `rhx init`, where it was removed for good. an init mid-rebase, as an install replays, takes none of it away and says what it left: so too in a merge, a cherry-pick, a revert, or a bisect. on a plain checkout it does
- an event's status is `kept`, `served`, or `failed`, and a `failed` one says why. only a skill is ever quarantined, never an event
- an event that failed is named at each turn's stop, to the clone it was for, or to each clone of the tree; many on one sock are one line. two
  verbs end that, for one event, or for all of them with `--status failed` in place of `--exid <exid>`:
  - `rhx set sock://<source> --exid <exid> --again` serves it once more, its tries at 0; it runs well, and no one is told again. cure its cause first: where it fails once more, that turn is told once more, and
    no more
  - `rhx del sock://<source> --exid <exid>` drops one no skill can ever take. its `exid` still reads `repeat`. an event with an invocation still
    owed can't be dropped, exit 2
- a box with no systemd user manager (a container, ci) gets no sock, a clone's too: `rhx init` skips socks with the reason and
  fix named, exit 0, with or without `--mechs socks` (`../domain=roles.mech/define.who-a-fault-blocks.md`)
- no sock binds a network port
- the role keeps no listener of its own: one left at an invocation's exit is ended as an orphan, save a keeper's kept process
- an invocation may call a keeper, or talk to its kept process, as any invocation may. a keeper may feed a sock; that is its usual work as a
  publisher

## .the seam — rhachet routes, downstream feeds

rhachet is an adapter framework, never a dependency on the path of an upstream. it owns the socket, the ledger, and the invocation;
what feeds the socket is downstream's choice.

| rhachet owns | downstream owns |
|---|---|
| the socket: bind, mode 0600, findsert, removal | what sets events into it, and how |
| the event line, its checks, the filter, and the stream's ledger | the upstream: protocol, auth, signature, wire format, and each event's `kind` |
| one invocation per event and matched trigg, under budget; retries; who is told of one that failed | the buffer, if any: a queue, or a watermark to catch up from |
| `rhx get\|set\|del sock://…` | fan-out of one upstream to several trees; a relay across boxes |

## .consumption, never publication

a sock trigg **consumes** a stream; it never publishes one, and it is blind to who does. every publisher sits downstream of
this seam, rhachet's own included:

- an **arbitrary stream**: any publisher's feed (a keeper's kept process, the phone, an sqs bridge)
- the **lifecycle streams**: the streams rhachet publishes about a clone or a mech, declared in
  `../../define.clone.lifecycle.streams.md`

a trigg treats both alike. its `source` gets events from a local socket, never from an upstream.

## .the install

a trigg is installed as a hook is: declared by its role, registered by `rhx init`, and removed when the role is. no verb
sets or dels a trigg at runtime; quarantine is its only brake.

| | hook | sock trigg |
|---|---|---|
| declared in | the role's build | the role's build |
| registered by | `rhx init`, into each actor's `hooks.dispatch.manifest` | `rhx init`, as one os unit per sock of the tree, which names each trigg on it |
| run by | the brain-cli, when its event fires | the os, when an event is set |

- **the os binds every sock.** a stream has one socket and one ledger per tree, relative to the gitroot:
  `.agent/.socks/<source>.sock` and `.agent/.socks/<source>.ledger/`. no clone listens
- **a registration is for the tree or for a clone.** the repo actor's triggs register for the tree, which is everyone: with an `actors.yml`, those of its `ambient:` actor alone. a
  clone's actor's triggs register for that clone. a role never says which: who carries it decides
- `rhx init` writes the os unit of each stream that an actor of this tree reads. an enroll writes only those of a role that the worktree itself doesn't carry, and that its clone is the first here to. while git is midway through a rebase or the like, an init adds no more than that. an enroll does so once its clone is up, and
  looks again as it ends, both in the background: no boot waits on it. the unit goes once no one
  carries it, neither the worktree's own roles nor a clone that is alive, with a socket or without: of two clones that carry it, the first to exit leaves it be. a
  wake changes no unit: an enroll or a clone's exit takes one away only where no one alive carries it; an init, where its role reads well and has no such trigg, too.
  a clone that is killed tells no one, so its units stay till the next of those three. a unit that cannot be written is skipped and named, exit 0
- `rhx init --mechs -socks` takes this worktree's socks away and remembers it: each enroll, exit, upgrade, and bare init leaves them out too, and no stop
  asks for them back, till an init that names socks. crons left out before it stay out too. what they still owe reads `failed`, `trigg-gone`, and is told; a new event is refused, exit 2. a `mech.yml` that isn't there is proof to an init alone that its socks are gone
- the socket is bound from install to removal, with or without a clone live; each wake is one short `rhx` process, on the bun
  fast path
- `.socks/` sits in dirs rhachet owns inside `.agent/`. rhachet findserts and gitignores them; roles never write there
- that `.sock` is a link. a unix socket path fits 107 bytes, and a deep worktree alone can pass it, so the os binds the socket
  in the user's runtime dir (`$XDG_RUNTIME_DIR`) and links the address to it. `rhx set` follows the link; so does a raw client
  that connects from the gitroot
- the path is no contract: a sender addresses a sock as `sock://<source>`, never by path. `rhx roles triggs socks get` lists
  each sock, its socket, and who is registered on it, for a raw client

## .the address

```bash
rhx set sock://<source> [--for-tree <dir>] [--for-clone @:<clone>] --what @stdin
```

| part | names | absent → |
|---|---|---|
| `sock://<source>` | the sock, by its specific name: `github.events` | required |
| `--for-tree` | which worktree: a dir, relative or absolute | the gitroot of the cwd |
| `--for-clone` | the clone the event is for: `@:<clone>` | the tree: everyone |

an event says whom it is for:

| set with | for | runs |
|---|---|---|
| no `--for-clone` | the tree: everyone | each matched trigg of the tree, once. never once per live clone |
| `--for-clone @:<clone>` | that clone | each matched trigg of that clone, for it alone |

- `--for-tree` picks which worktree, and naught else. an invocation that wants each clone told sets one event per clone
- each event wakes one short `rhx` process, for a clone too. it checks that the clone is LIVE and that its actor has a trigg on
  the stream. if not, the set is refused, exit 2, and names the clones that could take it
- `exid` is one per recipient: one text may go to two clones under one `exid`. the rate limit and the byte limit count
  per recipient, so one clone's flood takes no room from a peer or the tree
- the short form of `rhx roles triggs socks event set --into-sock <source>`, and `rhx get sock://…` and `rhx del sock://…` for `… event get`
  and `… event del`, each with `--from-sock <source>`, flag for flag
- rhachet knows no convention for where trees live on a box and keeps no registry: `--for-tree` is a dir the sender brings
- an address never leaves its box: a unix socket is local by nature

## .for the tree, or for a clone

an event for a clone is addressed to **a recipient**; an event for the tree is about **a subject**.

the test: **who must still care about this event once a clone exits?**

- only that clone → **`--for-clone`**. the event means naught without its recipient, so a set for a clone gone is refused,
  as it should be
- the tree (the repo, the branch, the service it deploys) → **no `--for-clone`**. the event must be kept with no clone live;
  its invocation decides which clone, if any, acts, and passes the event on

why an event for the tree, not events for clones alone:

1. **an event with no clone live.** a review lands overnight; an alarm fires while every clone is down. an event for a clone
   would be refused; one for the tree is kept, and its invocation may wake a clone, open an issue, or record it
2. **a publisher that knows no clone.** github knows "pr 42 on branch x", never `@:sub3`. with events for clones alone, every
   feeder would carry rhachet's clone domain to pick a recipient. the tree keeps feeders plain: one stable address, and the
   route decided once, inside the frame
3. **a feeder that deletes on `kept`.** it needs an endpoint that outlives a clone

the two compose: a feeder sets for the tree; the tree's invocation sets for a clone.

| use | for | who carries the role |
|---|---|---|
| a text from one clone to another | the recipient clone | every clone that may be texted |
| a subordinate gone idle | the director | the director; the invocation wakes the subordinate with its next task |
| github events | the tree | the repo actor; the invocation routes to the clone that drives the branch |
| slack events | the tree | the repo actor; one feeder per box fans out to each interested tree |
| aws alarms | the tree | the repo actor |
| sqs events | the tree | the repo actor; the feeder deletes each message once it reads `kept` |

a stream for a whole box has no owner yet: no actor is box-wide. a feed across boxes is a relay a role builds
(`howto.feed-a-sock.example=across-groves.md`).

## .the event line

one json object per line:

```json
{ "exid": "<unique within the sock>", "kind": "<a label>", "body": "<opaque>" }
```

- `exid`: required. `set` is idempotent: an `exid` already in the ledger replies `repeat`, exit 0
- `kind`: the label a filter reads, set by the sender. required where any trigg on the sock filters; else optional
- `body`: required, opaque. rhachet never parses it
- `occurredAt`: optional, an iso stamp: when it happened upstream. one that is no stamp is refused. `observedAt` is ours, as it is set
- the reply is one line:

  | reply | exit | means |
  |---|---|---|
  | `{ "kept": "<exid>" }` | 0 | in the ledger, on disk, once, with a status for each trigg it matched |
  | `{ "repeat": "<exid>" }` | 0 | already there |
  | `{ "filtered": "<exid>" }` | 0 | no trigg wants this kind; no record, no invocation |
  | `{ "refused": "<reason>" }` | 2 | fix it first |

  a feeder that drains a queue may delete the message on any exit 0

## .the ledger

the stream's ledger records each event it keeps, once, with a status per trigg. one record serves three needs:

- **dedupe**: `set` checks the `exid` against it
- **status**: `rhx get sock://<source> --exid <exid>` → per trigg that matched it, `{ exid, skill, status, occurredAt, observedAt, tries, invocation }`, status
  `kept | served | failed`; an `exid` never kept → `absent`, exit 0
- **history**: `rhx get sock://<source>` lists the latest per trigg, newest first. three outputs: `tree`, the default;
  `json`; and `echo`, each event as a skill reads it, once, oldest first

`--for-tree` and `--for-clone` select whose events, as on `set`.

- the ledger sits beside its socket, `<source>.ledger/`: one per stream per tree, gitignored, mode 0600, never off the box
- the ledger serves two needs, and evicts by which one an event serves:

  | an event that is… | serves | evicted |
  |---|---|---|
  | kept, not yet run (owed an invocation or a retry) | reliability | never |
  | failed, and no one has dropped it | whoever is told of it | never, till an `--again` or a `del` settles it |
  | done: served, or failed and dropped | observability | past either threshold, oldest first: `'MiB 10'` or `'P30D'` per recipient, rhachet's own values, the same for every sock. the first event a recipient is sent in a minute has each recipient of that sock looked at |

- a recipient whose events not yet run are at `'MiB 10'` has the next `set` refused, exit 2, `sock-full`, with the
  sock named; the sender keeps its event and retries. those that are done, or failed, take none of that room
- the dedupe reaches back only as far as the ledger: an `exid` evicted and then redelivered runs again, so a skill whose act
  must never repeat checks for itself
- a body may carry private content (a message, a comment): it stays local, behind mode 0600, and leaves only through `get`,
  to an invoker with access to the tree

## .the checks, before each invocation

rhachet checks that an event line is sound, and reads its `kind` for a filter; it never reads its body. an event an invocation
ignores is still an invocation, and in the ledger.

1. **well-formed**: one json object with an `exid` and a `body`, and a `kind` where a trigg on the sock filters; else refused
2. **new**: an `exid` already in the ledger replies `repeat`, exit 0, and starts no invocation, save for one that was kept and never begun; a redelivery never runs twice
3. **small**: an event over `'KiB 256'`, rhachet's own value, is refused; send a ref to the rest
4. **within rate**: arrivals past `'EVENT/min 120'` per recipient, rhachet's own value, are refused and recorded; a flood
   strikes no one
5. **inert**: the event line reaches the invocation on stdin only; never in argv, env, or a shell string, and its text is never run
   as a command

## .its budget

the trigg's own `budget`, or else its skill's, per invocation. never `proc.width`: a sock runs one at a time per trigg and
recipient, always. an invocation that waits on a kept process pays for its own wait.
(`../domain=roles.mech.budget/define.mech-yml-layers.md`)

## .example

```ts
// the role's build, in its `mech`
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
    // two triggs on one sock, each for its own kind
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

```bash
echo '{"exid":"gh:7f3e","kind":"review","body":{"pr":42}}' | rhx set sock://github.events --what @stdin
# → {"kept":"gh:7f3e"}
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md` · how to feed one: `howto.feed-a-sock._.md`
