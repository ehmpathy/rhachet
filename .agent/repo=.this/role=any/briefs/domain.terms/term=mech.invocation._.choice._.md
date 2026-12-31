# domain.term: invocation

term.chosen   = invocation
term.kind     = noun
term.boundary = mech
term.status   = DECLARED
term.synonyms.forbidden:
- run (the verb stays: a cron runs its skill, `rhx run`)
- execution
- call (a kind of trigg: `--trigg call`)

## .what

**each time a skill is invoked, whatever invoked it, begun or not.** its `outcome` says how it went: one that was `refused` never
began, and is an invocation all the same.

- a cron's tick that passes while the last invocation is alive invokes no skill, so it is none: it is a missed tick
- its name is its `slug`, and what it did, where it began, is its `report`
- its pair: what was **invoked**, and by which **invoker**. one skill that calls another is the invoker of its invokee
- told apart from an **invoke** (`term=mech.trigg.invoke`): that is the call a trigg has written down; an invocation is one time it was made

## .refs

- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/constraints/inventory.of=invariant.subdomain=roles.mech.budget.ledger.case=i013-one-mech-ledger-record-per-invocation.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/constraints/inventory.of=guarantee.subdomain=roles.mech.budget.ledger.case=g005-the-ledger-record-shape.md`

## .reason

- `term=mech.invocation._.choice.reason.md`
