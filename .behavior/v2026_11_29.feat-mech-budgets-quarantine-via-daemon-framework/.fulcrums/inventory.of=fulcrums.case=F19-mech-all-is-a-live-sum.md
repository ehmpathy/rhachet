# F19 — how `mech.all` is summed and what a breach of it does

- **fork 1, the scope**: (a) a role's `mech.all` sums the live runs of that role's mechs on the box;
  (b) it sums every role's runs. **taken**: (a) for a role's own `mech.all`, since a role can only
  speak for its own mechs; rhachet's default `mech.all` sums every live run on the box (q19)
- **fork 2, the sum**: each watcher writes its run's latest sample (role, mech, cpu rate, ram,
  births) to `$XDG_RUNTIME_DIR/rhachet/mech.live/<uuid>`, removed at exit, and sums its role's
  files once per second. a dead watcher's stale file is skipped when its pid no longer lives.
  no separate process sums, so no supervisor must run for a skill to be capped
- **fork 3, the verdict**: (a) strike the run that tipped the sum; (b) cancel it, record it, no
  strike; (c) refuse new starts only. **taken**: (b) for `pute` and `proc.births`, (c) for
  `proc.live`. a strike would quarantine a small mech for the role's crowd, which no fix to that
  mech could cure. the record keeps the count, so `statistics` shows how often a role hits its `mech.all` budget
- **keys**: only keys that sum at one instant: `pute.cores` (1_000 = one core), `pute.ram` in MiB,
  `proc.births` per 10s, `proc.live` as a count. `pute.cpu` and `time.wall` are totals over a run's
  life, with no sum at one instant, and are refused in `mech.all`. each key keeps one sense and one
  unit in every layer, so `mech.per` ≤ `mech.all` is a real comparison (`[i004]`)
- **rework**: clean — the live dir and the sum sit inside the watcher
- **confidence**: 60% — the scope and the no-strike verdict are guesses; a once-per-second sum lets
  the role run over its budget for up to one second
- **where**: yield point 1, `.how it works`; `case=11` [t4], [t5]; dimensions axis M, `[i005]`
- **verdict**: open
