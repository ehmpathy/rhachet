# F103 — `RoleTrigg` is one closed shape

- **amended by F336**: the object has its `repo` and `role` too, which no author writes; in a build, `triggs` sits in `mech`
- **fork**: what keeps a trigg from a new key per want, as `batch` was. (a) review alone; (b) a domain object per
  kind, each with its own keys; (c) one domain object, closed, whose keys are the same on all four kinds
- **taken**: (c). the wisher asked for the object, constrained, as the peer of `RoleSkill` (S124). its definition:
  `1.vision.domain.object=RoleTrigg.md`
- **why**: under (b) each kind still grows alone. under (c) a new key must earn its place on a hook, a cron, a sock,
  and a keep at once, and few wants do
- **best-guessed within it**

  | point | guess | confidence | why |
  |---|---|---|---|
  | the keys | `kind`, `source`, `filter`, `invoke`, `budget` | 90% | each answers one question, on every kind. there is no `slug`: only a skill has a name (F110) |
  | what differs by kind | inside `source` and `filter` alone | 90% | two places to read, never a third |
  | a sock's `ledger` and `rate` | cut; rhachet's own values for every stream | 80% | a stream is shared by every role that registers a skill on it, so none owns its ledger |
  | `allow.scheduler` | on a skill's entry alone | 85% | the skill is what calls the scheduler |
  | a mod | may change `budget` alone, its `reason` included | 85% | a consumer sets limits, never what runs |
  | an unknown key | named, never dropped in silence: a package's build fails; elsewhere that trigg is skipped and the stop refused (`[i021]`) | 95% | a key dropped in silence reads as one that works |
  | the build | one `triggs: { hook, cron, sock, keep }`, beside `skills`; `hooks.onBrain` still read | ruled | the build and `mech.yml` then share one set of keys |

- **rework**: clean — no trigg but a hook exists, and its older form still parses
- **confidence**: 90% for the shape
- **where**: `1.vision.domain.object=RoleTrigg.md`; `[i015]`; `g001`, `g007`; the catalogs
- **verdict**: the object ruled 2026-12-29 (S124), and one `triggs` in the build (S129); no top-level `reason` (F106);
  the rest of its table best-guessed
