# F139 — `IsoQuant` is written here, in a dir that lifts out whole

- **fork**: no code reads `'MiB 256'` yet; `ehmpathy/iso-quant` is an empty repo, not on npm. (a) build and release that
  package first; (b) write it here
- **taken**: (b), at `src/infra/quant/`, with no import from the rest of the repo, so it moves to `iso-quant` as is
- **why**: (a) blocks this pr on another repo's first release; the parser is small, about 150 lines
- **what it reads**: `CORE`, `B` to `TiB`, a size per second (`'MiB/s 50'`), and counts by noun (`TASK`, `EVENT`,
  `EVENT/min`)
- **rework**: clean — swap the import
- **confidence**: 85%
- **where**: `[i004]`; `g001`; `.dream/` has the lift
- **verdict**: best-guessed 2026-12-29
