# F315 — each long field of a record has a most

- **amended by F330 and F332**: `invoke` 416, `skill` 320, `left` 320, all others 1,872: 4,080 in all
- **fork**: a record is one line of at most 4096 bytes, so that appends side by side land whole. `invoke` may be a whole shell line, and `tree` a long path. two writers, one in c and one in typescript, must cut alike
  - (a) one order of fields to cut by, which both follow till the line fits
  - (b) a most for each field that has no size of its own, which together add up to less than 4096
- **taken**: (b). `invoke` 640, `skill` 384, `left` 384, `value` 192, `tree` 384, `trigg` 128, `actor` 192, `of` 128 in each sum, all others and the names of the fields 1,400: 3,960 in all
  - sharpened by a peer review: the first table had no most for `trigg`, `actor`, and `of`, which an author picks, and too little for the rest. so the test weighs the largest record both writers can write, and takes no figure of the table on trust
  - `node` has 8 characters of the boot id, as a run's name does
  - a cut field ends in `…`. `tree` isn't cut: past its most its `<tree8>` stands in its place, which each reader knows too
  - one table, `MECH_RECORD_SIZES`, and `#define`s in `gate.h`; a test compares the two
- **why not (a)**: an order needs both writers to measure, cut, and measure again, alike to the byte. with (b) a field is written the same whatever the others are
- **what it costs**: a call past 640 bytes reads cut in `ledger`, even where the line had room. for a plain command the address has a hash of the whole (F304), so two are still told apart
- **the rung**: constrain
- **amends**: F304, F310
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contract 9; `[g005]`
- **verdict**: best-guessed 2026-12-30, from a peer review
