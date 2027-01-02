---
rework: clean
revoke: two-way
---

# F366 — a slice is named by hashes, and a role by `repo=…/role=…`

- **the fork:** the flat file names each role, node, and box. a slug may have a dash, and systemd nests a slice by the dashes in its name
- **taken:**
  1. a slice is `rhachet-<tree8>-<role8>[-<skill8>].slice`, each part the first eight hex of a hash of its address. a plain node, with no systemd, keeps readable names
  2. a role is `repo=<repo>/role=<role>` in every line, as its dir is
- **why:** `rhachet-my-role.slice` would be put in a slice `rhachet-my.slice` that no one made. and one form of a role is one compare for the gate
- **what it costs:** `systemctl` shows hashes for a tree with a keeper. `mech cost` and `keepers get` say whose each is
- **confidence:** 95%
- **where:** `src/domain.operations/mech/budget/asMechNodesOfTree.ts`, `src/domain.operations/mech/address/asRoleAddress.ts`; the blueprint's contract 7
- **verdict:** null
