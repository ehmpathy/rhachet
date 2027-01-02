# howto.feed-a-sock.example=across-groves

a publisher on one box (grove) feeds a sock on another. a unix socket never leaves its box, and
rhachet never relays between boxes: the relay is the role's to build. three ways, from the lightest:

## .ssh — the remote `rhx` does the local write

```bash
echo '{"exid":"alarm:42","body":{"alarm":"api-5xx"}}' \
  | ssh box-b 'rhx set sock://alarm.events --for-tree ~/git/acme/api --what @stdin'
```

- auth is ssh's keys; the box-b user must own the socket (mode 0600)
- not durable: box b down → the send fails; the publisher retries or buffers

## .a queue — durable, through infra you own

- box a sends each event to a queue (sqs, or any queue both boxes reach)
- box b drains it into its own sock with a cron, as in `example=sqs`
- box b off → events wait in the queue

## .the phone — through the grove connection

- a clone on box a texts a clone on box b (`rhx phone.text set --into phone://grove=<b>/tree=<t>/clone=<c>`)
- the text lands in the phone stream, set for that clone; its invocation passes the event on
- fits an event addressed to one clone; for a tree's events, prefer a queue

## .what rhachet never does

- bind a socket that reaches across boxes
- open a network port for a sock
- forward an event from one box to another

⇒ parent: `howto.feed-a-sock._.md`
