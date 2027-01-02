# F79 — `iron` is a grid of resource × measure

- **fork**: disk caps are a wanted member of `iron` (S102). which disk use does `iron.disk` cap?
  (a) i/o throughput; (b) disk space; (c) both, as two keys
- **taken**: (c), and the shape spreads to every `iron` member: `iron.{cpu, ram, disk}.{size, rate}`.
  `size` is how much a run may occupy at once; `rate` is how fast it may use it. the cells with a
  kernel control are filled: `cpu.rate` (`cpu.max`, in cores), `ram.size` (`memory.max`),
  `disk.rate` (`io.max`), and `disk.size` (no kernel control; F81). `cpu.size` (a `cpuset` pin, not
  delegated) and `ram.rate` (no control) stay empty, and a value there is ignored and named, never a cause for
  `rhx init` to fail (S154)
- **why (c)**: the wisher wants space capped ("your ledger never grows beyond X gb"), and a rate cap
  bounds how far a measured size can overshoot between reads (F81)
- **why the grid**: one shape for every resource; a new control (a delegated `cpuset`) fills an
  empty cell, never a new key name
- **why cores for `cpu.rate`**: a core count reads at once ("two cores busy"); ms of cpu per second
  of wall is the kernel's own unit, and rhachet converts to it
- **depends on**: `disk.size` confinement (F80) and enforcer (F81); `disk.rate` where `io` is not
  delegated (F82)
- **rework**: clean — the key tree in `1.vision.domain.subdomain=budget.key.md`, `g001`, `i004`, the
  yield's key table, the budget-key catalog, `term=mech.budget.iron`
- **confidence**: 95% — the grid, cores, and both disk keys are the wisher's (S103)
- **where**: `1.vision.domain.subdomain=budget.key.md`; `1.vision.yield.md`; `g001`; `i004`; the
  budget-key catalog; `term=mech.budget.iron`
- **verdict**: ruled 2026-12-10 (S102 disk wanted; S103 the grid, cores, size and rate)
