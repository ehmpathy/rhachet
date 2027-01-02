# F202 — a bad batch goes on in tenths

- **amended by**: F209, no size is kept between wakes, and a split whose every part fails stops
- **fork**: a run of 1,000 events ends badly, and no exit code says which one did it. how does the wake find it?

| | one bad line in 1,000 | all 1,000 bad |
|---|---|---|
| (a) each alone | 1,001 runs | 1,001 runs |
| (b) in halves | 21 runs | 1,999 runs |
| (c) in tenths | 31 runs | 1,111 runs |

- **taken**: (c). near the best of the one, and near the best of the other: a dead credential, which fails them all, is as usual a day as one bad line
- `most` on each event says how many its next run may have. `--again` clears it, so a cured credential serves all of them in one run
- **the rung**: constrain
- **amends**: F182
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contract 12, codepath d; `[i018]`, `[g007]`; usecase 10
- **verdict**: best-guessed 2026-12-30, from a peer review
