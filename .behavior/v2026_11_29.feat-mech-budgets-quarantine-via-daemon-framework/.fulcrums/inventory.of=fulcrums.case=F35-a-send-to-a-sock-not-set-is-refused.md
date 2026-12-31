# F35 — a sock not set keeps no subscription

- **fork**: an event reaches a sock no skill has set (a `socket` send; an `onlylive` `run` and a
  `buffered` `pull` are not run at all). (a) refuse at the source, and name the set command; (b) queue
  the event, and serve it once a skill sets the sock; (c) set the sock on the first event
- **taken**: (a). for a `socket` send: refused, exit 2, the set command named. for an `onlylive`
  `run` and a `buffered` `pull`: not run, so naught is queued. (c) has rhachet start
  what no skill asked for, against rhachet starts naught. (b) needs a subscription while the sock is
  not set, so rhachet would listen on the role's behalf without a call; and an event queued for a
  sock nobody sets waits forever, unseen. (a) tells the sender at once, with the fix
- **rework**: clean — the refusal becomes an enqueue in one place
- **confidence**: 75% — a sender that cannot know whether the sock is set must now handle a
  refusal; a skill that sends usually also owns the `set`, which lowers that cost
- **where**: `[i012]`; `case=15`
- **verdict**: open; the sources it names are superseded by F40 (a remote source is an adapter, and
  an adapter not run keeps naught)
- **restated under F47 and F41** (2026-12-02): "not set" is now "no socket bound": the role is not
  installed in that tree. (a) stands: a `rhx set sock://<source>` where no socket of the stream is bound is refused,
  exit 2, with `rhx init` named (`case=15` [t0]). no adapter is run, so the adapter half is void
- **restated under F121**: an event `--for-clone` is refused, exit 2, where the clone is not live or its actor has no
  entry on the stream, and the clones that could take it are named
