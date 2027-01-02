# S191 — no boolean flags across contracts

## .said

2026-12-31, as two operations were given a boolean field in what they return:

> boolean flags are a codesmell

> across contract boundaries

> forbidden boolean flags yes

## .settled

- no boolean flag crosses a contract boundary. it is forbidden, not merely discouraged

## .landed

| what | where |
|---|---|
| the rule | `.agent/repo=.this/role=any/briefs/rule.forbid.boolean-flags-across-contracts.md` |
| the two fields | `syncHooksForLinkedRoles` returns `errors` and `spared`; `getLinkedRolesWithHooks` has a `find` phase |
