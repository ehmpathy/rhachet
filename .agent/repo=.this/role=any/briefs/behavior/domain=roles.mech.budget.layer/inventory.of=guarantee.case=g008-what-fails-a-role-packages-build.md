# g008 — what fails a role package's build

## .promise

`rhx repo introspect`, which every role package runs before a release, refuses a role, exit 2, and names the role and what
to add, where the role has:

- no `boot.yml`, where it has a brief, or a skill that can run. a role with neither has naught to boot, so it owes none
- a `boot.yml` with no token budget (`budget.tokens`)
- a skill or a trigg that no budget of its role reaches: none of its own, and no `budget.per` for the role. a skill is a
  file under `skills/` that can run. a keeper is a skill, so it needs one too. a trigg that calls another package's skill
  needs one of this role's, since no budget of that skill is in sight here
- a hook, under `triggs` or `hooks.onBrain`, that is no single `rhx` call of a skill: `bash <file>`, `node -e`, a wider shell line, `rhachet run --init`.
  the refusal prints the move (F303). an `rhx` call that is still under `hooks.onBrain` passes, since an older rhachet reads that place alone
- a fault that `rhx init` would ignore or skip:
  - a `mech.yml` written by hand. a package's is generated from the `mech` of the role's build, so one by hand would ship
    to no one; the refusal says where its text goes
  - a trigg with a key outside the five (`kind`, `source`, `filter`, `invoke`, `budget`), no `filter`, or a repeat of
    another
  - a hook whose filter is no regex that compiles
  - an `invoke` whose skill none of the package's own roles has, only where the call names no other `--repo`
  - a budget value that is mistyped, has no unit, sits where it may not, or is above its maximum
  - a keeper with no `reason`

this is the one list of what fails a package's build, and every other doc cites it. it is also the one place a budget is
demanded: rhachet ships no default, so a role not yet released has no limit until its author, or the repo, writes one
(`[i003]`). a published role gets its budgets at its next release. a minor release may add a line to the list, never take
one away outside a major.

## .exclusions

- the text of a refusal, beyond the role, the file, and what to add
- the order of the checks
- what the same fault does in a role of `repo=.this`, or in a repo that uses the package (`[i021]`)

## .proof

an acceptance test per line: a role package with one such role is refused, exit 2, and the role and the lack are named;
with the lack filled, it packs
