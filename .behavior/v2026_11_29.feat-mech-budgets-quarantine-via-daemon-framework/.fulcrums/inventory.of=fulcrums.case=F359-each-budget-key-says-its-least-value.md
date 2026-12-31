---
rework: clean
revoke: two-way
---

# F359 — each budget key says its least value, and a manifest's shapes are plain types

- **the fork:** two gaps the blueprint left, met as the domain objects were written.
  1. may a budget value be zero? `B 0` of disk is a skill that writes naught, and is worth a budget. `MiB 0` of ram ends each invocation before its first line
  2. are `RoleMechManifest`, `RepoMechManifest`, and `MechManifestBudget` classes, as "each interface that a role writes is a class too" says?
- **taken:**
  1. `MECH_BUDGET_KEYS` has a `least` per key: `zero` for `iron.disk.size` alone, `above-zero` for the rest. the parser reads it, and a value below it is `ignored`, with one that fits
  2. they are plain types. `MechBudget`, `MechBudgetLayers`, `RoleSkill`, and `RoleTrigg` are classes
- **why:** the table is where each fact of a key is declared once, so its floor is there too. and a class would check on construction what the parser checks with a line and a fix; a manifest is sparse and may have faults, so a constructor that throws is the wrong gate for it
- **what it costs:** a role's build is checked by the compiler and by the package build, not by a constructor
- **also:** the other objects of `src/domain.objects/mech/`, as the outcomes and the ledger's records, are written in the phase that first reads them, so none stands unused
- **confidence:** 95%
- **where:** `src/domain.objects/mech/MechBudgetKey.ts`, blueprint contracts 1 and 4
- **verdict:** null
