# inventory.of=assumption — mech budgets and quarantine

> what this behavior's correctness rests on, kept by the world, not by rhachet. each entry: the
> claim, its evidence, its strength, its blast radius, the response a break must cause, and a
> review-by date.

the tree of every constraint: `inventory.of=constraint._.md`.

## .census

11 entries across 7 subdomains of `roles.mech` (`1.vision.domain._.md`). one break is deliberate evasion and accepted out
of scope (`a006`). a broken assumption never blocks an enroll or a boot: each exits 0, and the stop names the break
(`rule.forbid.blocks-on-enrollment`). where each older number went: `archive/index.of=constraints.v2026_12_29.tsv`. the number `a008` is retired, and never reused.

## .entries

| subdomain | case | kept by | on break |
|---|---|---|---|
| `roles.mech.budget.watch` | `case=a001-each-seat-runs-where-rhachet-can-set-limits` | the operator of the box, and how the seat was started | surfaced |
| `roles.mech.budget.watch` | `case=a002-the-kernel-keeps-cgroup-limits-true` | the linux kernel | surfaced |
| `roles.mech.triggs` | `case=a003-the-user-systemd-manager-runs-the-units` | systemd, and the box's linger | surfaced |
| `roles.mech.budget.watch` | `case=a004-the-kernel-confines-and-counts-an-invocations-writes` | the linux kernel | surfaced |
| `roles.mech.triggs.hooks` | `case=a005-the-brain-cli-keeps-its-hook-contract` | the brain-cli supplier | surfaced |
| `roles.mech.skills.keepers` | `case=a006-a-mech-does-not-evade-on-purpose` | the mech's author | accepted, out of scope |
| `roles.mech.budget.quarantine` | `case=a007-a-small-local-write-lands-whole` | the local filesystem | absorbed |
| `roles.mech.triggs.socks` | `case=a009-a-publisher-reuses-an-exid-for-a-redelivery` | the publisher | absorbed |
| `roles.mech.budget.watch` | `case=a010-the-invoker-lives-through-its-invocation` | the human and the oom killer, who may end the invoker | surfaced |
| `roles.mech.skills.keepers` | `case=a011-docker-is-the-users-own` | the owner of the box | surfaced |
| `roles.mech.budget.ledger` | `case=a012-the-journal-keeps-what-an-invocation-writes` | journald | absorbed |

each entry's file is `constraints/inventory.of=assumption.subdomain=<subdomain>.case=<case>.md`.
