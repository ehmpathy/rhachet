---
rework: clean
revoke: two-way
---
# F330 — a key is priced by what it caps

- **amended by i038**:
  - which reader is asked goes by the record: `box` is null → `ofRun`, else `ofBox`. one skill may be a keeper and a guard, and a guard's run is in no box
  - a box's cpu rate is one mean from the first look at a node to the last, never the highest of its pairs: two looks some ms apart read above the cap. less than a minute in all says naught
  - `box.slowed` is new: how long its rate slowed the box, between its runs too
- **amended by i037**: (b) is taken back, and what stands is (a), with the rule of which to read in one table
  - `ram`, `depth`, and `cpuShare` are the run's own again. each run of a keeper had its box's most since that was made, so a postgres showed up once per call, and under whoever called; a lifetime's cpu share said neither work nor wait
  - `box` has what a sum has: its node, what was in use, the most since that node was made, and its cpu in all. the most within a span is read by the one rule that sums have, `asMechNodeMost`
  - a look at the box as of now has the shape of a record's, its dir's count file with it, so no second reader is owed per key
  - a box's cpu rate is the rise between two looks, never the mean of its life
  - a key that spreads is marked neither far above nor near: its figure is a mean
  - `MECH_KEY_FIGURES` has `ofRun` and `ofBox` per key, each of that key's own unit
  - confidence: 95%

- **fork**: a keeper's ram and depth cap its box, and its record had those of its run, a docker client of some 40 MiB beside a postgres at 880. `cost` would call a sound budget "far above", and whoever set it by that figure would have postgres ended. where is the box's figure?
  - (a) new fields for it beside the run's: `cost` then has to know which to read, per key and per skill
  - (b) the same two fields, read off whatever that key caps: `own/`, or the box
- **taken**: (b), for `ram`, `depth`, and `cpuShare`. the run's own were of no use there: no budget of the keeper binds them
  - `cpu` stays the run's, since `time.cpu` caps the run
  - `box: { node, cpu }` is new. a kept server burns cpu between runs, and who burns cpu is what this work began with. so `statistics` has it, "kept up", "at least"
  - `disk.own` is new: a skill's own two disk keys had no figure at all
  - `MECH_KEY_FIGURES` has one reader per budget key, so a key with no figure won't compile
  - `cost` counts in what the box has now, since it grows after its last run
- **the rung**: reuse, of two fields and of the kernel's figures; one field and one figure are added, for what no field had
- **what it costs**: `invoke` is cut at 512 bytes, no more 640, so that a record still fits in one append
- **amends**: F305, F310, F315
- **confidence**: 94%
- **where**: blueprint, contracts 9 and 17, "what a report costs"; `[g005]`; usecase 17
- **verdict**: null
