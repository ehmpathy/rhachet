# F51 — who wakes a retry, with no daemon

- **amended by F185**: an event that found no room is no retry; its own run waits for the room, 10 minutes at most
- **amended by F224**: an event that waits 10 minutes after a bad try is told of at the stop, with `rhx init` to try it now

- **fork**: a sock run is cancelled; its event is owed up to 3 tries (F30). with no daemon (F47), no
  process waits to retry it. (a) each sock run, under the copy's lock, drains every event kept but not
  yet ran, oldest first; and a per-tree sweep timer, written by `rhx init --socks`, wakes a drain for a
  copy no new event reaches; (b) the next event alone drains; a copy that gets no event leaves the
  retry owed forever; (c) the failed run sets its own event again before it exits
- **taken**: (a), best-guessed. (b) strands a retry silently, which `rule.forbid.failhide` forbids.
  (c) cannot work: a run cancelled at its breach is killed, so it cannot act after
- **rework**: clean — one unit per tree and one drain loop in the sock entrypoint
- **confidence**: 70% — the sweep period (a minute?), whether one sweep timer serves every sock of
  the tree, and ~~how a clone's copy is swept (its own process may drain on a timer of its own)~~ are
  each unchecked. this changes behavior: a retry may land up to one sweep period late. a clone's copy is no more:
  F121 has one ledger per stream per tree, drained by the same rule
- **where**: the yield (`.the frame`); `[i018]`; `case=_` `frame.sock.retry.orphaned`; yield q23
- **verdict**: ruled 2026-12-03 — (b). the next event's run drains every unrun event of its stream,
  under the stream's lock, oldest first. no sweep timer. a retry owed on a stream that gets no new event
  waits, visible as `kept` in `rhx get sock://<source>`; it is never lost, only late
