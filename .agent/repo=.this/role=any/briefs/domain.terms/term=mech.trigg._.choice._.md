# domain.term: trigg

term.chosen   = trigg
term.kind     = noun
term.boundary = mech
term.pair     = `term=mech.skill`
term.status   = DECLARED
term.synonyms.forbidden:
- trigger (the full word; fine in plain english, never for this concept)
- entry
- event source
- entrypoint
- invoker (a skill's invoker may be a human, a clone, or a trigg)
- launcher

## .what

**what a role declares to have a skill run on its own: a `source`, an `invoke`, and an optional `budget`; a hook and a
sock also name a `filter`, or `null`.** a mech is a skill or a trigg, never both: the skill is the work, and a trigg says when it
runs, with which params, and under which limits.

| trigg | what fires it |
|---|---|
| `hook` | a brain event |
| `cron` | the clock |
| `sock` | an event set into its source |

a process left alive on purpose is no trigg: it is a keeper, a skill (`term=mech.skill.keeper`).

its object is `RoleTrigg`, the peer of `RoleSkill`. the shape is closed: an author writes five keys, the same on all three kinds,
`kind`, `source`, `filter`, `invoke`, `budget`; the file it stands in says its repo and its role. a trigg has no name, and what fires it belongs to no role. what differs by kind
differs inside `source` and `filter` alone. each `source` is an address or the command that gets its events. why a
budget sits above the default is a `reason` inside that budget.

a role's build keeps triggs under one `triggs: { hook, cron, sock }`, beside `skills`, both in its one key `mech`; `mech.yml` keeps the
same two headers.

🐰 triggs are for kids.

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.object=RoleTrigg.md`
  — the object, each key, and where a new want goes
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs/philosophy.rhachet-waits-so-role-code-does-not.md`

## .reason

- `term=mech.trigg._.choice.reason.md`
