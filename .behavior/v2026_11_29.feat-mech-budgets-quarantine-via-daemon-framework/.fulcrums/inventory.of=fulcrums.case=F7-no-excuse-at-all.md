# F7 — no excuse at all, not only no load excuse

- **fork**: the wish names the `cpu-loaded` / `wall-loaded` excuse. the nheuron patch `tm_strike` carries three more: `wall-waited` (wall between 1× and 5× its budget is excused when cpu share is low), `cut-starved` (a timeout is excused at cpu pressure ≥ 25), and a share gate (no marker unless strikes are ≥ 5% of the key's runs in the window). keep them, or drop them with the load excuse
- **taken**: drop all four. on a loaded box a run waits in the cpu run queue, so its wall rises while its cpu share falls: `wall-waited` excuses exactly the breach `wall-loaded` excused, under a new name. `cut-starved` is the load excuse read from `/proc/pressure`. the share gate means a mech run 100 times an hour needs 5 strikes, not 3, and the wish says the third strike writes the marker. each strike record carries `cpu_share` (cpu ÷ wall) and `queued` (run-queue ms from `/proc/<pid>/schedstat`) as data a human reads, never as a gate
- **rework**: clean — each excuse is one branch to delete
- **confidence**: 80% — the read that a waited wall and a loaded wall look alike rests on how the linux cfs scheduler counts wall; it is not yet measured on the demo box
- **where**: yield `.how it works`, pushback footnote; `case=2`
- **verdict**: open
