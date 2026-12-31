---
rework: clean
revoke: two-way
---

# F417: a link whose file the package dropped is taken away

- **the fork**: a new version drops its `mech.yml`, `boot.yml`, or `keyrack.yml`. main leaves the old link, which then leads nowhere. leave it, or take it away?
- **taken**: take it away, and tell it as `(removed)`. a file a human put there stays
- **weighed**: leave it, as main does: each reader of `mech.yml` would take a sound role for a broken one, for good
- **its limit**: `briefs/`, `skills/`, and `inits/` that a package drops whole keep their dead link, as on main
- **confidence**: 90%
- **where**: `invoke/link/execRoleLink.ts`
- **verdict**: null
