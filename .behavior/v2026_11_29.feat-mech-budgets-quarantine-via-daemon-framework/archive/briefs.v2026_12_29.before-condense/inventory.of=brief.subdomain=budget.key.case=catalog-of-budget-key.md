# brief: catalog.of=budget-key

- **path**: `briefs/behavior/domain=roles.mech/catalog.of=budget-key._.md`, with one member per key
- **teaches**:
  - the tree: `time.{wall, cpu}` (totals over a run, as `IsoDuration`),
    `iron.{cpu, ram, disk}.{size, rate}` (hardware caps, as `IsoQuant` words), `proc.{width, depth}`
    (the shape of the process trees, in tasks); `iron.cpu.size` and `iron.ram.rate` empty, each with why
  - the units: cores for `cpu.rate` (`'CORE 2'`, and how rhachet turns it into `cpu.max`); iec sizes
    (`MiB`); cpu time as cores × wall (`'CORE 2' × 'PT90S'` bounds `time.cpu` at 180s); tasks for
    `proc.*` (`'TASK 64'`), processes and threads alike
  - `proc.depth` is per root, so it is refused under `budget.sum`; a role's tasks never pass
    width × depth
  - the group names, from `domain.terms/term=mech.budget.iron._.choice._.md` and its `size`,
    `rate`, `core` peers, and `term=mech.budget.proc._.choice._.md` with its `width`, `depth`,
    `task` peers
  - five axes per key: grain · enforcer · answer · layer · kind
  - the two answers, a term pair: a rate **spreads** a run, every other key **strikes** it
    (`domain.terms/term=mech.budget.spread._.choice._.md`, `term=mech.budget.strike._.choice._.md`; F88)
  - the forbidden cells, each with its invariant: a `time.*` key under `budget.sum` or that sets its own limit for a kept process (a keeper has one budget, and `time.*` totals its run alone);
    `proc.depth` under `budget.sum`; `proc.width` on an entry (it is the skill's); a
    `rate` that strikes; a value in an empty cell; a unit of another family
  - the disk keys: landlock confines, a write counter caps size and paces writes (F80, F81, F82); a
    keeper takes them in its one budget, which caps the run and the kept process together (F87)
- **draws from**: the route's `1.vision.domain.subdomain=budget.key.md`; invariants i005, i004, i008
- **status**: owed.now
