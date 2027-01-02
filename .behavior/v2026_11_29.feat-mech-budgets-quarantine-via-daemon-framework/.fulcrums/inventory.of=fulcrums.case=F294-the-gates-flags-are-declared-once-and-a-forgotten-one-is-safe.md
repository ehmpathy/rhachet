# F294 — the gate's flags are declared once, and a forgotten one is safe

- **fork**: typescript and bash both write the gate's flags, and c reads them, with no one place that says which fit whom. and a guard whose caller forgets `--guard` has its denial go by the journal, where it may be lost
  - (a) one more word that says who calls: `call`, `tick`, `event`, `hook`, `guard`
  - (b) the kind of `--trigg` says it already, but for a guard and a plain hook. so the plain one is marked, `--plain`, and a hook with no mark is a guard
- **taken**: (b), with one table, `MECH_GATE_FLAGS`, by kind of trigg. a flag that isn't that kind's, or isn't known, is `unable flags`, before aught begins. one case list judges both writers and the reader
- **the rung**: reuse, of `--trigg`; and constrain
- **what it costs**: a plain hook's keeper whose caller forgets `--plain` has its daemon ended, and is told
- **amends**: F287
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contract 8, codepaths a and b, the tests
- **verdict**: best-guessed 2026-12-30, from a peer review
