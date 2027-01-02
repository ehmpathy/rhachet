# F126 — a refused event is one run ledger record

- **fork**: `[i017]` says a refused event is recorded, and not where. (a) the run ledger, as `refused`, with the sock as its
  trigg; (b) the stream's event ledger; (c) only the reply
- **taken**: (a)
- **why**: one place counts every refusal, so `statistics` shows a flood beside the rest. (b) would make an event that was
  never kept look kept, and its `exid` would read `repeat` once its sender fixed it and set it again
- **a repeat and a filtered event leave none**: the sender was denied naught. `case=15` had a repeat as `refused`; it is
  repaired
- **a flood cannot fill the disk**: at the ledger's cap the oldest records drop (`[i014]`)
- **rework**: clean — one record kind
- **confidence**: 80%
- **where**: `[i013]`, `g005`, `[i017]`, `case=15` [t1]
