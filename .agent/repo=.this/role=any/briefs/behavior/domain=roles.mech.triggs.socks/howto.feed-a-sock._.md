# howto.feed-a-sock

a sock is a stream, and its entries run skills on it (`catalog.of=mech.kind=sock.md`). rhachet binds the sock's socket,
records each event in the stream's ledger, and runs each matched entry's skill for it; what sets events into it is yours.
this cluster shows how.

## .the one move

set one event; read one line back.

```bash
echo '{"exid":"gh:7f3e","kind":"review","body":{"pr":42}}' | rhx set sock://github.events --what @stdin
# → {"kept":"gh:7f3e"}
```

- `kept` means in the stream's ledger, on disk: rhachet will run it, or say at each turn's stop that it failed. never lost
- in a burst the socket may be full for a moment; `rhx set` tries again by itself, so a sender builds no loop for it
- `{"repeat":"gh:7f3e"}`, exit 0, means that `exid` is already in the ledger: `set` is idempotent, so
  a repeat is a success
- `{"filtered":"gh:7f3e"}`, exit 0, means no entry on that sock wants this `kind`: a success too, with
  no record and no invocation
- a `refused`, exit 2, means fix it first: a clone that is not live or has no entry on the stream (the reply names the clones that could take it), every matched skill quarantined, malformed, no `kind` where an
  entry filters, over cap, over rate
- no reply, exit 1, means it isn't known to be kept: send it again. a typo in the `mech.yml` of a role that reads the sock is no such case: the event is `kept`, its peers run, and that role has it once the typo is fixed
- check one later: `rhx get sock://github.events --exid gh:7f3e` → its status, per entry
- one that failed: `rhx set sock://github.events --exid gh:7f3e --again` serves it once more; `rhx del sock://github.events --exid
  gh:7f3e` drops it

## .many events per invocation

a busy stream wants one invocation for many events, so its entry says how many: `rhx get sock://<source> --output echo --limit 1000`. an invocation takes up
to that many of those that wait, one per line, and never waits for more. what happens where such an invocation goes wrong:

| what is wrong | what rhachet does | cost, of 1,000 |
|---|---|---|
| one bad event | splits the batch in tenths, and again, till that one is alone; the rest are served | 31 invocations |
| what the skill leans on is down | each part of the first split fails too, so it stops there. each event has spent one of its three tries, and waits for the next wake | 11 invocations per wake |
| it is back up | the next wake begins with a full batch again | 1 invocation |
| it stays down through a third wake | each event is at its last try, and may read `failed` only by an invocation of it alone. so one branch goes on, down to the oldest ten: those read `failed`, and the rest stay `kept` | 31 invocations, and ten events given up, at that wake and each after |

- no strike comes from an invocation of many, for a key it broke
- a wake is the next event set into that sock, a `rhx init`, an enroll, or a `quarantine del`, whichever is first. on a busy stream three may pass in
  seconds, so even a short outage may fail a few, ten a wake at most. once the upstream is back, one invocation serves all that are `kept`, and
  `rhx set sock://<source> --status failed --again` serves all that failed, in full batches
- on a quiet stream no wake may come. so an event still `kept` 10 minutes after it was set is named at the stop, one line per sock and skill: how
  many wait, why, the command that prints what the last invocation wrote, and `rhx init` to have them served now
- an entry with no `--limit` has one invocation per event in an outage too
- a skill may see one event a few times, so its act must bear a repeat

## .address a sock

| target | the call |
|---|---|
| this tree: everyone | `rhx set sock://<source>` |
| one clone, in this tree | `rhx set sock://<source> --for-clone @:<clone>` |
| another tree on this box | `rhx set sock://<source> --for-tree <dir>` |
| a clone in another tree | `rhx set sock://<source> --for-tree <dir> --for-clone @:<clone>` |
| another box | never directly; see `example=across-groves` |

a stream has one socket and one ledger per tree. an event for the tree runs each matched entry once, never once per live
clone; to tell each clone, set one event per clone. the choice: `catalog.of=mech.kind=sock.md`, `.for the tree, or for a clone`.

## .the six rules of a publisher

1. **take the `exid` from the upstream item**, not the delivery, wherever a catch-up can replay it.
   then a live event and its replay dedupe
2. **label each event with its `kind`** (`review`, `check`), so an entry may filter. a filter reads the
   `kind` alone, never the `body`
3. **delete or ack upstream only after `set` exits 0** (`kept`, `repeat`, or `filtered`)
4. **check the upstream's authenticity before you set.** rhachet never reads a `body`, so it cannot
   check a signature
5. **run as a keeper or a cron, never an ad hoc daemon.** then the publisher is measured, and struck and
   quarantined where a budget reaches it, like any mech (`rule.forbid.mech.daemons`)
6. **a publisher that reads its token from keyrack needs no declaration for it**: the keyrack daemon is rhachet's own
   (`../domain=roles.mech.skills.keepers/define.keeper.md`)

## .two patterns, by what you have

| you have | pattern | missed while the box is off |
|---|---|---|
| infra to host a queue | **buffered**: the upstream posts to your queue; a cron drains it into the sock | naught; the queue keeps it |
| no infra | **only live**: a keeper's kept process keeps the upstream's live feed open, started on boot, reconnects by itself | what the upstream sent while it was down, unless it replays from a watermark |

## .the examples

| example | upstream | pattern | publisher |
|---|---|---|---|
| `example=github` | github webhooks | only live | a keeper around `gh webhook forward` |
| `example=sqs` | github or slack, via api gateway → sqs | buffered | a cron that drains the queue |
| `example=slack` | slack socket mode | only live | a keeper with the socket-mode client |
| `example=across-groves` | a publisher on another box | either | a relay the role builds: ssh, a queue, or the phone |

⇒ parent: `catalog.of=mech.kind=sock.md`
