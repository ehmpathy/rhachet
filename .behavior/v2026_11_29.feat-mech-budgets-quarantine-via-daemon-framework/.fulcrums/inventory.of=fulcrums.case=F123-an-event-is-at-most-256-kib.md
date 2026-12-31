# F123 — an event is at most 256 KiB

- **fork**: how large one sock event may be (`[i017]` left it open). (a) `'KiB 256'`; (b) `'MiB 1'`; (c) no cap but the
  ledger's
- **taken**: (a)
- **why**: a stream keeps up to `'MiB 10'`, and an event with no run yet is never dropped. at 256 KiB at least 40 of the
  largest fit before the sock refuses; at 1 MiB, ten. a github review delivery is tens of KiB. a larger one is refused,
  exit 2, with the cap named; its sender sets a smaller body, with a ref to the rest
- **rework**: clean — one number, the same for every sock
- **confidence**: 75%: the delivery sizes are from memory, not measured. a github push of many commits can pass 256 KiB
- **where**: `[i017]`, `g007`, `2.1.criteria.blackbox.yield.md` usecase 10
