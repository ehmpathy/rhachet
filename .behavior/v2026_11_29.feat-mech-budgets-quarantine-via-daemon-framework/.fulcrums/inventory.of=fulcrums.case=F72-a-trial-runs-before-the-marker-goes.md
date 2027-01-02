# F72 — a trial runs before the marker goes; a bare apply is the human's own risk

- **fork**: F65 said `--mode apply` lifts and the next run is the trial. `case=8` shows the
  opposite order: `del --trial 3 --mode apply` runs the mech's corpus three times first, and removes
  the marker only if all three stay under; a breach leaves the marker. `case=8` [t3] and the cell
  `hum.del.notrial` also show a bare `del --mode apply` that removes the marker with no trial. (a)
  F65's order, the demos rewritten; (b) the demos' order, the entry rewritten
- **taken**: (b).
  - with `--trial N`: the trial runs first, each run watched as any; the marker goes only if every
    trial run stays under every key. a breach in the trial is a strike, and the marker stays
  - with no `--trial`: `--mode apply` removes the marker at once. the human owns that risk; the
    plan names `--trial 3` as the measured path (F1)
  - a seat may not apply a del: `--mode apply` needs a human at a tty, as the meters do; a seat may
    plan one and name it
- **supersedes**: F65
- **rework**: clean — `[i009]`, `g004`; `case=8` gains a seat-refusal step
- **confidence**: 70% — the trial's corpus needs a fixed case per mech; a mech with none can only be
  lifted bare. the tty test as the human gate is borrowed from the meters, unmeasured here
- **where**: `[i009]`, `g004`; `case=8`; cell `hum.del.notrial`
- **verdict**: best-guessed 2026-12-10, from the second blind review (items 1, 2). superseded in
  part by F78 (S101): any actor, a clone included, applies a `--trial` del; only the bare del stays
  a human's. superseded whole by F105 (2026-12-29): no trial
