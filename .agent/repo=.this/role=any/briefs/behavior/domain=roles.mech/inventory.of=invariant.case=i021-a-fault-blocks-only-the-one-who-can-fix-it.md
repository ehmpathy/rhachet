# i021 — a fault blocks only the one who can fix it

## .statement

a fault of a role blocks only the one who can fix it, at the last moment before it reaches someone else. whose role it is
decides which check that is:

| whose role | who can fix it | what blocks | what only names it |
|---|---|---|---|
| a package's role, in its own repo | its author, before a release | the build: `rhx repo introspect` exits 2, and names the role, the file, and what to add | — |
| a role of `repo=.this` | anyone here, now | an enrolled clone's stop, the first of each turn | `rhx init`, `rhx enroll`, and the boot |
| a package's role, in a repo that uses it | no one here | naught | `rhx init` alone: no boot and no stop says a word of it |

a mod's fault is the repo's own, whoever's role it changes: the second line. the table of each fault, cell by cell, sits in
`define.who-a-fault-blocks.md`. what the build refuses is `g008`; what never blocks an enrollment is `[i020]`.

a box that cannot limit an invocation, or a limit it cannot keep, is no fault of the role: the invocation goes on, and the record and the stop
name it (`a001`, `[i001]`).

## .baseline

a trigg with no `filter`:

- in a package's role, in its own repo: the build refuses it, and the role is never released
- in a role of `repo=.this`: the trigg is skipped, all else installs, and the clone's stop names it until it is fixed
- in a package's role, in a repo that uses it: the trigg is skipped, and `rhx init` names it. no one there is stopped, or told at a stop

## .boundary cases

- a broken budget value: the build refuses it; elsewhere it is ignored alone, and the next layer's value binds, with a
  `budget.per.maximum` as the limit on all (`[i003]`)
- a budget value above its maximum: the build refuses it; elsewhere it is lowered to the maximum, and named
- a keeper with no `reason`: the build refuses it; elsewhere only its `keeper` key is ignored, and the stop names the absent
  reason. what a new one leaves is an orphan; one read well here before stays a keeper till it is fixed (F230)
- a skill or a trigg that no budget of its role reaches: the build refuses it; in a role of `repo=.this`, `rhx init` and
  `rhx roles mech cost` name it, and the stop doesn't, since no limit is a choice a repo may make (`[i003]`, F155). the repo's
  `.agent/budget.mech.yml` applies where there is one, else its invocations are measured only
- a `mech.yml` that will not parse: the build refuses it; elsewhere the role keeps what it last had there, and one never read there installs none of its triggs (`[i020]`)

## .break paths

- a fault that stops someone who cannot fix it, or is told at their stop · a check that stops a clone where the author is the one who could fix it ·
  a role released with a fault its repo would skip · a fault told to no one

## .demo

owed: one acceptance test per cell of the table of `define.who-a-fault-blocks.md`. the command that blocks exits 2 and
names the fix; each that only names it exits 0, and the sound parts install
