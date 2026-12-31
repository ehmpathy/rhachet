---
rework: clean
revoke: two-way
---
# F438: a mod sets a trigg's budget, and finds that trigg by its `source` and `invoke`

- **the fork:** a mod may set the budget of a package's trigg. does it have to repeat the trigg's `filter` to name it?
- **taken:** no. `source` and `invoke` name it. a `filter` that a mod writes is ignored, and named
- **weighed:** a whole copy of the entry would go stale the day the package edits its filter
- **confidence:** 93%
- **where:** `mech/manifest/asRoleMechManifestModded.ts`; the invariant i004
- **verdict:**
