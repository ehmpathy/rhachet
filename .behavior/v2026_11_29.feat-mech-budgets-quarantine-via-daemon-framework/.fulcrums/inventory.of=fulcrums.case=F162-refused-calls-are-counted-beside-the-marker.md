# F162 — refused calls are counted beside the marker, one byte each

- **fork**: each boot and each stop says "refused 41 calls since". from where?
  - (a) the run ledger, read back to the day the quarantine was set: up to a GiB, at every turn of every clone that carries the role. and
    the count falls as old days drop
  - (b) a count beside the marker
- **taken**: (b). each refusal adds one byte to `clone=<clone>.refused`, and the count is the size of that file
- **why a byte and not a number**: an append needs no lock and no read, from c, bash, and typescript alike; a number that two gates add to
  needs both
- **its cap**: at `'MiB 1'` it grows no more, and the text says "more than 1,048,576" (`[i014]`)
- a `del` takes it away with the marker, so a new quarantine starts from 0
- **rework**: clean — one append, one stat
- **confidence**: 95%
- **where**: `[g003]`, `case=9` [t1.5]; blueprint, contracts 10 and 16
- **verdict**: best-guessed 2026-12-30, from a peer review
