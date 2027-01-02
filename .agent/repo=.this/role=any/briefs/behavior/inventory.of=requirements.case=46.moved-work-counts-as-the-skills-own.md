# requirement: what a skill starts counts as its own, wherever a tool of the box puts it

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a box may have a place of its own for some work: one has each jest run ask systemd for a scope of
`test.slice`, so that run, its workers, and all they use leave the skill that began them. a skill that
starts jest, or any program of that shape, is judged by all of it:

- with a budget that reaches it, the work is taken back into the skill's own node, so each key binds
  it, and a breach ends all of it
- with none, it stays where the box wants it, and what it used there is on the skill's record: cpu,
  ram, processes, and what it left alive
- a clone, a keyrack daemon, and a skill called by a skill are each on their own account, as before

## .clamp

`src/domain.operations/mech/invocation/gate/native/src/away.rs`: the gate walks what its first process
started, a quarter of a second in, then ever more seldom, up to each two seconds; and once more before
it ends one, or passes a signal on.

a program that leaves its parent and moves, both between two looks, is not found (`[a006]`).

## .proof

- `src/domain.operations/mech/invocation/gate/gate.away.integration.test.ts` — a program that has
  systemd move it, with workers, below a parent that isn't moved:
  - no budget: `[t0]` the workers stay in the box's scope, and their cpu and their count are on the
    record; `[t1]` one left alive there is named, and goes on
  - a budget: `[t0]` they are back in the skill's node; `[t1]` past `time.cpu` all of them are ended;
    `[t2]` a ctrl-c before the first look ends them too

status: proven

## .source

the wisher, 2026-12-31, on the route
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework` (seed S192).
