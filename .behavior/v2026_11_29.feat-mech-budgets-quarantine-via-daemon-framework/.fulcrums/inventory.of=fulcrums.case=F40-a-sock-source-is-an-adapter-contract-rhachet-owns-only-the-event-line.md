# F40 — a sock source is an adapter contract; rhachet owns only the event line

- **fork**: where a sock's source ends and a service begins.
  - (a) rhachet speaks each transport: it dials a `websocket`, serves or relays a `webhook`, and
    checks a webhook's signature (F37, F39)
  - (b) rhachet owns three adapter contracts and one plug, the event line
    (`{ id, mark?, body, attrs? }`); a supplier's skills speak each service
- **the razor** (would this line of rhachet change if the service changed?), against (a):
  - `webhook: { path }`: a path means naught without a listener, and the relay that replays it is a
    service's tool (`gh webhook forward`)
  - `websocket: { url }`: auth handshake, envelope acks, and heartbeats differ per service (slack
    socket mode acks each envelope)
  - the signature check: `X-Hub-Signature-256` is github's scheme; slack signs another way
  - the delivery id: a github header; generalized to the event line's `id`
  - the loopback listener of F39, and the check for the gh extension: the github adapter's
- **taken**: (b). three contracts:
  - `socket`: rhachet is the supplier
  - `onlylive: { run, catchup? }`: the source keeps naught for the box. rhachet keeps the mark of
    the last event whose run ended, and hands it to `catchup` at each start, so a missed event
    arrives on revival
  - `buffered: { pull, ack }`: the source keeps each event until acked. an ack only after the run
    ends under budget; the queue's dead-letter policy owns a poison event
- **the two remote tiers**, named by what the source keeps for the box (a peer pair of one length):
  a supplier with infra wires a service as `buffered`; one without falls back to `onlylive` with a
  catch-up from the mark. github and slack each ship as both
- **supersedes**: F37 (the transports are now contracts), F38's dream of the queue (the contract
  ships in this pr; the sqs adapter and its provision are a supplier's), F39 (the github adapter's
  choice, no longer rhachet's)
- **rework**: clean — the `from:` keys, `[i017]`, the examples in `case=14` and `case=15`
- **confidence**: 85% — the open parts: whether an `onlylive` with no `catchup` is allowed at all, and
  the dedupe window for `id`
- **where**: `catalog.of=mech.kind=sock.md`; `[i026]` to `[i017]`, `[i005]`, `[g006]`; yield
  `.the daemon framework`; `case=14` [t2]; `case=15`
- **verdict**: superseded by F41 — a sock is a unix socket and its skill; rhachet runs no adapter
  (`onlylive`, `buffered`) and dials no upstream. downstream feeds the socket with
  `rhx set sock://<source>` (the sock catalog's seam table)
