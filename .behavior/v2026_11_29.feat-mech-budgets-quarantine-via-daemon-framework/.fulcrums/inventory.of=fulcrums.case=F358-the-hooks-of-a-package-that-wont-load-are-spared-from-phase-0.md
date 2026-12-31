---
rework: clean
revoke: two-way
---

# F358 — the hooks of a package that won't load are spared from phase 0

- **fork**: with the stitcher gone, bhrain 0.46.0 won't load, and `rhx init` here pruned its six roles' hooks, the route's guards among them, and exited 1. (a) wait for phase 9, where the enrollment repairs are; (b) take that one repair now
- **taken**: (b): `getOneRolePackage`, `isRoleWantedHere`, and the hook sync's use of them. the rest of the repairs stay in phase 9
- **why**: phase 0's own accept asks for it, and each install in between would take the guards off this route
- **its shape**: `syncHooksForLinkedRoles` returns two lists, `errors` and `spared`, and a caller fails over the first alone. a role its registry names no more is a phase of its own, `find`, and loses its hooks as today
- **what it costs**: a role that is gone for good, whose dir is still here, is named and still exits 1, as on main, till phase 9
- **confidence**: 95%
- **where**: `src/domain.operations/{role,init/hooks,brains}/`
- **verdict**: null
