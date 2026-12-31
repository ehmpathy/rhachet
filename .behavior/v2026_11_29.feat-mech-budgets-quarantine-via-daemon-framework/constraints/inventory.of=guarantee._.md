# inventory.of=guarantee — mech budgets and quarantine

> what rhachet promises, across its release boundary, to the role authors and repos that build on
> it. a break needs a major version. each entry names the surface a consumer touches, cites the
> invariants behind it, and lists its exclusions: what a consumer can observe and must not lean on.

the tree of every constraint: `inventory.of=constraint._.md`.

## .census

8 entries, one per surface a consumer touches, across 7 subdomains of `roles.mech`
(`1.vision.domain._.md`).

## .entries

| subdomain | case | surface | consumer |
|---|---|---|---|
| `roles.mech.budget.layer` | `case=g001-mech-yml-keys-and-units-are-stable` | the generated `mech.yml`, the sparse mods, and the repo's opt-in `.agent/budget.mech.yml` | role authors, repos |
| `roles.mech.budget.layer` | `case=g008-what-fails-a-role-packages-build` | `rhx repo introspect`, the build of a role package | role authors |
| `roles.mech.budget.watch` | `case=g002-a-breach-is-cancelled-and-struck` | the verdict on an invocation | role authors |
| `roles.mech.budget.quarantine` | `case=g003-a-quarantined-mech-is-refused-with-the-del` | the refusal of an invocation, and the boot and stop notice | seats, invokers of a skill |
| `roles.mech.budget.report` | `case=g004-the-mech-verbs-and-their-exit-codes` | `rhx roles mech …` | humans, invokers in code |
| `roles.mech.budget.ledger` | `case=g005-the-ledger-record-shape` | the mech ledger of the box, read for this worktree or with `--scope grove`: each record names its `skill`, `trigg`, `invoke`, `clone`, and `tree` | readers of `ledger --follow --output json` |
| `roles.mech.triggs.crons` | `case=g006-a-cron-runs-its-skill-once-per-tick-one-invocation-at-a-time` | a cron's build declaration and its tick | role authors |
| `roles.mech.triggs.socks` | `case=g007-the-sock-declaration-the-event-line-and-the-set-are-stable` | a sock's build declaration, the event line, `rhx roles triggs socks event set\|get` | role authors, publishers |

each entry's file is `constraints/inventory.of=guarantee.subdomain=<subdomain>.case=<case>.md`.

the lift needs no human: `g004` promises a `quarantine del` that any actor may apply, a clone included. it acts on the
worktree it is run in, or on the box with `--scope grove`, and is picked by
`--skill`, `--trigg`, and `--clone` (F105, F120); `g003` promises that an event whose matched skills are all quarantined is
refused and kept for none (for its recipient), that where only some are quarantined it is kept for the rest and the skipped are named
(F73), and that no refusal names an off switch (F69).

## .gaps

- no guarantee yet covers `rhx init` as a trigg install surface; `g006` and `g007` each name it
  as the install verb of their kind
