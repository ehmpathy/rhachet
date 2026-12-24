# F3 — no owner auth; an explicit `unpin` is owner intent

- fork: the wish says the pin is lifted "by the clone's owner". rhachet holds no owner identity for a clone. options: (a) any explicit `unpin` lifts it; (b) only the `by` recorded on the pin may lift it; (c) a human-at-a-tty gate, as `git.release.uses` does
- taken: (a). the harm the wish names is an implicit swap from a route or hook; none of those call `unpin`. (b) breaks when the pinning clone is dead; (c) blocks a clone that owns its own seat
- rework: clean — a check added in front of `unpin`
- confidence: 75%, since the wish's word "owner" may mean more than intent
- where: `1.vision.yield.md` evaluation cons; inventory row #23
- verdict: open
