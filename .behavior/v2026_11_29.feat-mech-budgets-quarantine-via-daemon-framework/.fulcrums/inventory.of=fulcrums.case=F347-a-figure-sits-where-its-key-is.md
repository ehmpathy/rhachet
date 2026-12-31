---
rework: clean
revoke: two-way
---

# F347 — a figure sits where its key is in a budget

- **fork**: how is a measured figure named? (a) as each shape has it, flat: `ramMost`, `depth`, `tasks`, `cpuRate`; (b) in the tree a budget has, `time`, `iron`, `proc`, with small parts that every shape shares
- **taken**: (b). `iron.ram.size` is judged by `used.iron.ram.size`, in an invocation, a sum, a box, the watch's own cost, and what it freed
- **the shared parts**: `MechLevel` is `{ now, max }`, for whatever rises and falls; `MechRamLevel` adds `cache`; `MechBreach` is `{ key, value }`; `MechStamp` is `{ at, by }`
- **why**: one figure had three names, by who read it: `ram.most`, `ramMost`, `ram`. so a reader had to learn each shape, and `MECH_KEY_FIGURES` tied each key to a name that said naught of it
- **settled with it**: a skill's own dir goes from `around.disk.own` to `used.iron.disk`, since it is what that invocation used. where a figure can't be, it isn't there: an invocation that is over has no `now`
- **what it costs**: some 92 bytes more in a record. the cut lengths of `skill`, `invoke`, and `left` give them up, so a record's most is as it was, 4,080 bytes
- **amends**: F310, F315, F330, F339, F340, by their names alone. fulcrums before this one have the old ones
- **confidence**: 95%, ruled; which parts are shared best-guessed
- **where**: blueprint, contracts 9, 10, and 17; `[g005]`
- **verdict**: ruled 2026-12-30
