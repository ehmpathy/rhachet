# domain.term: proc

term.chosen   = proc
term.kind     = noun
term.boundary = mech.budget
term.status   = DECLARED
term.synonyms.forbidden:
- task
- live
- call

## .what

**the group of budget keys that limit the shape of a mech's process trees.** each invocation is one tree: the
process its call starts is the root, and every process and thread it starts lives under it. two
keys, both in tasks:

| key | counts | example |
|---|---|---|
| `proc.width` | root tasks alive at once: one per invocation of the skill, on each trigg by itself, whoever the invoker | `'TASK 2'` |
| `proc.depth` | tasks alive under one root, the root included; for a keeper, the invocation and its kept process together | `'TASK 64'` |

it reads "2 tasks wide, 64 tasks deep".

```ts
budget: {
  proc: {
    width: 'TASK 2',
    depth: 'TASK 64',
  },
},
```

`depth` is per root, always, so `budget.sum` refuses it; `width` sums there. so a role's tasks never pass its
`budget.sum` width × its `budget.per.maximum` depth.

one of three peer groups of a budget, beside `time` and `iron` (`term=mech.budget.iron`).

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills/catalog.of=mech.kind=skill.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills.keepers/define.keeper.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`
  (the key walk; subdomain `roles.mech.budget.key.proc`)

## .reason

- `term=mech.budget.proc._.choice.reason.md`
