---
rework: clean
revoke: two-way
---

# F391: when `roles cost` tells of skills too

- **the fork:** `roles cost` is the boot's cost, and then the skills' (F92). it has flags that make sense for a boot alone, and a stop hook that calls it each turn.
- **taken:** the skills' half follows where a person asks of a role, or of `--all`. with `--what`, `--subject`, or `--when` it is the boot alone, and `--since` beside one of those is exit 2. outside the root of a worktree it is the boot alone, unless `--since` was given. `roles boot cost` is the boot alone, always.
- **weighed:** a stop hook that read the ledger each turn would cost what it is there to save. an answer with half of it left out unsaid is the risk: `--help` names both commands.
- **confidence:** 90%
- **where:** `invokeRolesCost`
- **verdict:** null
