# F16 — the in-flight dao's writers keep `findsertClaim` and `upsert`

**the fork:** (a) `findsertClaim` + `upsert`, per `rule.forbid.nonidempotent-mutations` (its
`.dao method naming` lists `findsert` / `upsert` / `delete`) · (b) `genClaim` + `set`, per
`rule.require.get-set-gen-verbs` (its scope names "all dao methods").

**taken:** (a).

**why:**
- two booted rules name the same dao method two ways. both are blockers in their own text, so no
  name satisfies both
- the dao was `set` / `setClaim` at i001; the arch-hazards-behavior lane (i001 nitpick.3) asked
  for (a), and it landed. the arch-opport-decomposition lane (i003 nitpick.2) now asks for (b).
  to flip back would reopen the first ask, and the next round would ask for (a) again
- (a) names the idempotency on the method itself, which is the property a retry needs: a
  `findsert` never overwrites, an `upsert` always does. `gen` and `set` say the same thing in the
  domain-operation vocabulary, which the dao is not

**rework:** clean — two renames inside one dao and its six callers.

**confidence 60%:** the two rules overlap at the dao; which one governs a dao method is a repo
call, not a driver's.

**where:** `src/access/daos/daoAwsSsoLoginInflight/index.ts`.
