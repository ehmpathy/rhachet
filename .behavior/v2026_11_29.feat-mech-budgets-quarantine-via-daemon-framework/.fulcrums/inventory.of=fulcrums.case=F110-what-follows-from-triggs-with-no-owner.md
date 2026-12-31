# F110 — what follows from triggs with no owner

- **fork**: a trigg belongs to no role (S141, F109). what does each part of the design that assumed one become?
- **taken**: the owner goes, wherever it stood. best-guessed, line by line:

  | point | was | now | confidence |
  |---|---|---|---|
  | `slug` on a trigg | optional, the skill's name by default | gone; five keys. an entry is told apart by its `source` and `invoke` | 90% |
  | how a mod finds an entry | by slug | by its `source` and `invoke`, as the role wrote them | 85% |
  | two entries alike in both | a clash of slugs | refused where authored; widen the `filter` | 85% |
  | a stream's socket | one per role: `.socks/repo=<repo>/role=<role>/<source>.sock` | one per tree: `.agent/.socks/<source>.sock` | ruled |
  | a source two roles name | refused as ambiguous | the same stream; an event runs each role's match | ruled |
  | a stream's event ledger | one per sock | one per stream per tree, for clones too (F121); it keeps each event once, with a status per skill | 85% |
  | what strikes and a quarantine cover | an entry | a skill on a trigg | ruled |
  | what a budget and "one run at a time" cover | an entry | an entry | 90% |
  | a flood past a stream's event rate | refused, a breach and a strike | refused and recorded, unstruck: the publisher floods, no skill does | 80% |

- **the catch**: two roles that pick one name for two streams get each other's events. a stream's name says whose
  events they are: `github.events`, never `events`
- **rework**: clean — no sock, cron, or keep exists yet
- **where**: `1.vision.domain.object=RoleTrigg.md`; `[i006]`, `[i012]`, `[i017]`, `[i019]`, `[i015]`; `g001`, `g007`;
  the sock catalog; `[i015]`, `[i019]` (from requirements 29, 30)
- **verdict**: the ruled lines 2026-12-29 (S141); the rest best-guessed
