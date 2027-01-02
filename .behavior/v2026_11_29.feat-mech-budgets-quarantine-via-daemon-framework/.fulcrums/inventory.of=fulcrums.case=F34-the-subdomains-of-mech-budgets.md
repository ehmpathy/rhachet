# F34 — the subdomains of mech budgets

- **fork**: mech budgets split into subdomains, and every constraint carries one as a coordinate.
  where do the seams sit? (a) by the budget key tree alone, `pute` · `time` · `proc`, which leaves
  the strike, the quarantine, keeps, and the framework with no home; (b) by what each part owns, with
  the key tree as one subdomain that splits again
- **taken**: (b). 13 subdomains, listed with what each owns in `1.vision.domain._.md`:
  `budget.layer`, `budget.key` (and `.pute`, `.time`, `.proc`), `watch`, `strike`, `quarantine`,
  `keep`, `scheduler`, `daemon`, `ledger`, `report`. the key tree is walked on five axes in
  `1.vision.domain.subdomain=budget.key.md`, and each forbidden cell names its invariant
- **edges**:
  - `strike` vs `quarantine`: kept apart, since a strike is a record of one cancel and the quarantine is a
    marker that stops the next run. one could merge them
  - `watch` vs `budget.key`: a key says what is measured, `watch` says how a run is cut. a merge
    would hide which part a kernel assumption serves
  - `report` has only a guarantee: a read surface, kept as its own seam so criteria can add what a
    read must show
- **rework**: clean — a coordinate in each filename and a column in each summary
- **confidence**: 70% — the seams are argued, not given; the wisher named the split, not its seams
- **where**: `1.vision.domain._.md`; the three constraint inventories
- **verdict**: open
