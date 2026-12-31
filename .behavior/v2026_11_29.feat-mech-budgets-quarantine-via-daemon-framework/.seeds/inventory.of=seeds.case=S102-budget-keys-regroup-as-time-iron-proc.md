# S102 — the budget keys regroup as `time`, `iron`, `proc`

## .said

ok, so now lets zoomin on the term pute; maybe it should be budget.$term calc, comp, host; i worry about comp and host as too ambiguous

chip is pretty good actually; iron is good too ; ;;; and nice, that sounds like a good idea; It also simplifies a rule we already have: "a keep takes no time.wall or pute.cpu" becomes "a keep takes no time.* key". A keep has no run to total over.

wait, why not iron?

iron might be ambiguous?

yeah lets go with iron, hardware resources

chip would be ambiguous ; iron budget is more intuitive and has room to grow

defo disk caps we'd care about

## .settled

- `pute` retires. the key tree regroups by grain: `time` is the totals over a run, `iron` the
  hardware a run uses live, `proc` the process counts
- `pute.cpu` → `time.cpu`; `pute.cores` → `iron.cores`; `pute.ram` → `iron.ram`; `proc.{pids, live}`
  unchanged
- the group name is `iron`: hardware resources. `chip` is rejected as ambiguous; `iron` reads more
  intuitive and has room to grow
- the keep rule simplifies: a keep takes no `time.*` key, since a keep has no run to total over
- disk caps are a wanted member of `iron` (`iron.disk`); its shape is best-guessed in F79

## .landed

| where | what |
|---|---|
| `.agent/repo=.this/role=any/briefs/domain.terms/term=mech.budget.iron._.choice._.md`, `…reason.md` | the term, its rejected names, the `iron law` dispute |
| `.fulcrums/…case=F79-iron-is-a-grid-of-resource-by-measure.md` | `iron.disk` as both a size and a rate (ruled by S103) |
| `constraints/…case=i004-…`, `…case=g001-…`; the other constraints | `time.*` per run only; the three groups and their units; `pute` refused |
| `1.vision.domain._.md`; `1.vision.domain.subdomain=budget.key.md` | subdomains `budget.key.time`, `budget.key.iron`; the walk, with `iron.disk` |
| `1.vision.yield.md` | the key table, the yaml, q29 |
| `1.vision.experience.case=*` | the budgets reshaped |
| `appendix/view.mech-*.html` | the keys and the snippets |
| `.agent/repo=.this/role=any/briefs/behavior/**` | the catalogs, the budget-key catalog, the sock examples |
| `.agent/repo=.this/role=any/briefs/behavior/inventory.of=requirements._.md` | disk caps, owed |
