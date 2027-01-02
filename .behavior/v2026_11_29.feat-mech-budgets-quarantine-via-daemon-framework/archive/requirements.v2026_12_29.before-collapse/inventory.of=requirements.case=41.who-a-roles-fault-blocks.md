# requirement: a role's fault blocks its author, and no one else

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a fault blocks only the one who can fix it, at the last moment before it reaches someone else. whose role it is
decides which check that is:

| | a package's role, in its own repo | a role of `repo=.this` | a package's role, in a repo that uses it |
|---|---|---|---|
| who can fix it | its author, before a release | anyone here, now | no one here |
| what blocks | `rhx repo introspect`, in the build | an enrolled clone's stop, the first of each turn | naught |
| what only names it | — | `rhx init`, `rhx enroll`, the boot; each exits 0 | the same; each exits 0 |

| the fault | a package's role, in its own repo | a role of `repo=.this` | a package's role, in a repo that uses it |
|---|---|---|---|
| no `boot.yml` | the build fails | the stop is refused, and names the file to add | a notice |
| no token budget | the build fails | `rhx init` adds one (`5000`) and says so | a notice |
| a skill or a trigg that no budget of its role reaches | the build fails | the stop names it; the repo's `.agent/budget.mech.yml` applies where it exists, else its runs are measured only; `rhx init` writes no budget | a notice; the same applies |
| a boot over its budget | the build fails | the stop is refused | a notice |
| a `mech.yml` that won't parse | the build fails | none of its triggs install, and its skills run under the repo's `.agent/budget.mech.yml`, where there is one; the stop is refused | the same, with a notice |
| a broken trigg: a key outside the five, no `filter`, a repeat of another | the build fails | that trigg is skipped, all the rest install; the stop is refused | that trigg is skipped, with a notice |
| a broken budget value: mistyped, no unit, or where it may not sit | the build fails | that value alone is ignored, and the next layer's binds; its skill runs, its trigg installs; the stop is refused | the same, with a notice |
| a budget value above its maximum | the build fails | it is lowered to the maximum; the stop is refused | the same, with a notice |
| a keeper with no `reason` | the build fails | its `keeper` key is ignored and named, so what the skill leaves is an orphan; the stop is refused | the same, with a notice |
| a box with no delegated cgroup (ci, a container, an ssh login) | not a fault of the role | runs go on unwatched, their record says `unwatched`, and one stderr line names the fix; the stop names it once per turn | the same |
| a cap this box cannot keep (a disk key on an old kernel) | not a fault of the role | the skill runs, its other caps bind, and its record names the key; the stop names it once per turn | the same |

- **the next layer's value binds**: the skill's own, then the role's `budget.per.default`, then the repo's. a
  `budget.per.maximum` always caps, the role's and the repo's, whichever is lower: where no layer sets the key, the
  maximum is the value
- the first column is the release gate, listed once in
  [requirement 37](./inventory.of=requirements.case=37.a-role-with-no-boot-yml-is-not-released.md)

- a build failure exits 2, and names the role, the file, and what to add
- 🔴 `rhx init` never fails, in any column ([requirement 39](./inventory.of=requirements.case=39.enrollment-is-never-blocked.md))
- a mod's fault is the repo's own, whoever's role it changes: the second column

## .clamp

| part | clamp |
|---|---|
| a boot over its budget, all three columns | shipped: `assertRegistryWithinBudget`, `rhx roles cost --all --when hook.onStop` |
| the `5000` token budget that `rhx init` adds | shipped for `role=any` alone; owed for each `repo=.this` role |
| the rest | owed |

🔴 today `assertRegistryWithinBudget` skips a role with no `boot.yml`, or with no budget in it. so "no budget" passes
where "over budget" fails.

## .proof

owed. one acceptance test per cell: the command that blocks exits 2 and names the fix; each command that only names it
exits 0, and the sound parts install.

status: owed

## .source

the wisher, 2026-12-29 (seeds S135, S140, S142, S144; fulcrum F107), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`; amended by the wisher, 2026-12-29 (seeds
S151, S152, S153, S154): a box that cannot cap runs them unwatched, no default budget is written, no keyrack
declaration is owed, and a maximum caps where naught else is set.
