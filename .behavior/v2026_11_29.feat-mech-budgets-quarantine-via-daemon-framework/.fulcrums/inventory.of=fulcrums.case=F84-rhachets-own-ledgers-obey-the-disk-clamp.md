# F84 — rhachet's own ledgers obey the disk clamp

- **fork**: the watch that caps a role's disk use writes ledgers of its own, and a refusal storm grows
  them without bound (q17). do they fall under the same clamp?
- **taken**: yes. every ledger rhachet writes declares an `iron.disk.size` in the same words, and
  stays within it (`[i014]`)
- **what differs at the cap**: rhachet's ledger has no run to cancel, so it drops its oldest done
  records. a strike in its window, a live marker, and an unrun event never drop
- **where the recursion ends**: the check is part of the append. the invoker reads the ledger's size,
  drops if it must, and writes. no second process watches it, and no ledger records the drop, so
  naught is left to clamp (`[i011]`)
- **why not wrap the ledger write as a mech of its own**: each ledger append would then be a run, and
  each run appends a record
- **the caps**: `'GiB 1'` for the run ledger, one per box with one cap (F122, F124), and `'MiB 10'` per sock stream. where a repo changes one is open: beside `budget` in
  `.agent/mech.yml` is the guess
- **the reach**: rhachet's other append-only files have the same gap and no cap: an actor's
  `roles/enrollment.jsonl`, and the clone daemon's day logs. caught as a dream, not in this pr
- **rework**: clean — one check in one append path
- **confidence**: 90% that they are clamped (the wisher's); 70% on drop-oldest and the cap values
- **where**: `[i014]`; `[i013]`; `1.vision.yield.md`; q17
- **verdict**: the clamp ruled 2026-12-28 (S105); the response at the cap best-guessed
