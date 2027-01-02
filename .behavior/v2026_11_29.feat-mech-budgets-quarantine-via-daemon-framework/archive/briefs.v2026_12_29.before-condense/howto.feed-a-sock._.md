# howto.feed-a-sock

a sock is a stream, and its entries run skills on it (`catalog.of=mech.kind=sock.md`). rhachet binds the sock's socket,
records each event in the copy's ledger, and runs each matched entry's skill for it; what sets events into it is yours.
this cluster shows how.

## .the one move

set one event; read one line back.

```bash
echo '{"exid":"gh:7f3e","kind":"review","body":{"pr":42}}' | rhx set sock://github.events --what @stdin
# → {"kept":"gh:7f3e"}
```

- `kept` means in the copy's ledger, on disk: rhachet will run it, or put it in the event quarantine. never lost
- `{"repeat":"gh:7f3e"}`, exit 0, means that `exid` is already in the ledger: `set` is idempotent, so
  a repeat is a success
- `{"filtered":"gh:7f3e"}`, exit 0, means no entry on that sock wants this `kind`: a success too, with
  no record and no run
- a `refused`, exit 2, means fix it first: no live copy, every matched skill quarantined, malformed, no `kind` where an
  entry filters, over cap, over rate
- check one later: `rhx get sock://github.events --exid gh:7f3e` → its status and runs

## .address a sock

| target | the call |
|---|---|
| this tree's copy | `rhx set sock://<source>` |
| a clone's copy, in this tree | `rhx set sock://<source> --for-clone @:<clone>` |
| another tree on this box | `rhx set sock://<source> --for-tree <dir>` |
| a clone in another tree | `rhx set sock://<source> --for-tree <dir> --for-clone @:<clone>` |
| another box | never directly; see `example=across-groves` |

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
