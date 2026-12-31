# i018 — a kept event is never lost

## .statement

an event its sender read as `kept` ends in a run, or in the event quarantine; it is never lost and
never dropped unseen. a poison event moves to the event quarantine after three tries; an event for a
clone that exited moves there marked `recipient gone`. neither blocks the events behind it, and
neither quarantines the skill that ran it.

## .baseline

- a cron drains an sqs queue into the tree's copy of `github.events`. for each message it reads
  `kept`, then deletes the message. the box loses power mid-burst; at the next wake, every kept
  event not yet run is served
- one event's run breaches its wall three times. it moves to the event quarantine, its status reads
  `quarantined`; the next event runs, and the sock stays live
- `@:sub3` has two texts kept and unrun when it exits. both land in the event quarantine with
  `recipient gone`, never retried (F42)

## .boundary cases

- the event cannot be made durable: the reply is a refusal, never `kept`; the sender keeps its
  message
- the run that serves the event is killed: the event stays `kept`, and the next wake serves it. a retry that waits for
  the next event may wait for ever, so the next `rhx init` or boot drains it too
- a poison event: one strike in all, on that sock. a retry's cancel is `struck: 0`, and the event's last try strikes
  (`[i002]`); the clone it was meant for
  is told at its next boot and stop, with the event, the key each try broke, and the replay command;
  an event with no clone named tells the human (F30)
- the oldest-first order stays true across retries (`[i011]`)
- a clone that exits mid-run: that run is cancelled as any run at its exit; its event follows
  `recipient gone`, not the retry rule
- the tree's copy: never `recipient gone`; it outlives any clone
- an entry removed with kept events owed to it: its owed runs drop, each recorded. the last carrier of a copy removed
  with kept events still unrun: they are served, or moved to the event quarantine, before the copy goes (`[i014]`)
- an event ledger at its byte cap with no done event to drop: no event is dropped; the copy refuses
  the next set, exit 2, `ledger full of unrun events`, with the copy named, until a run completes
  (F55)

## .break paths

- `kept` sent before the event is durable · an event kept only in memory while its sender deletes
  its upstream copy · a poison event retried forever, which starves every event behind it · a
  poison event that quarantines its skill for the tries of one event · events deleted with the clone's dir · an event dropped
  after its third try with no record and no one told

## .demo

`case=15` [t1], [t2]
