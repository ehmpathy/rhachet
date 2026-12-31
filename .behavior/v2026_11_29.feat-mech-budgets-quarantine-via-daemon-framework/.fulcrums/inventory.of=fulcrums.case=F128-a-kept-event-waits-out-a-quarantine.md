# F128 — a kept event waits out a quarantine

- **fork**: an event was replied `kept`, and its skill is quarantined on that sock before the run. (a) it waits as `kept`, and
  the `del` serves it; (b) it moves to the event quarantine; (c) it is dropped
- **taken**: (a)
- **why**: `kept` is a promise (`[i018]`), so not (c). the event is not at fault, so not (b): it would be told as poison, and
  someone would replay each by hand
- **the `del` is a wake too**: it serves what waits, oldest first. else, with no new event, they would wait for the next init
  or boot, though the skill was free
- **it cannot pile up**: while the skill is quarantined a new event for it alone is refused (F73), so only those already kept
  wait
- **rework**: clean — one more wake
- **confidence**: 80%
- **where**: `[i018]`, usecase 10 of `2.1.criteria.blackbox.yield.md`; found by the matrix, stone 2.2
