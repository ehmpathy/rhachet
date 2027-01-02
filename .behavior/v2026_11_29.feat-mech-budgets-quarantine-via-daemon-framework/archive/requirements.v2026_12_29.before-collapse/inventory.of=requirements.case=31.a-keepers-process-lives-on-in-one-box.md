# requirement: a keeper's process lives on, in one box

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

a skill that declares `keeper: { reason }` is a keeper. `rhx <keeper>` runs it as any skill runs: it is written as a shell command,
and it exits. what it leaves alive is its kept process.

- the keeper has one budget. `time.*` totals the run and ends with it. `iron.*` and `proc.depth` cap the run and the
  kept process together
- rhachet makes one box per keeper, per worktree, with the same name each time, capped before the run starts. the run is
  inside it, and so is each process it leaves. params make no second box
- a second call runs the skill again, so the skill finds what is already up
- a container lands in the box with no line from the skill's author: for the length of the run, rhachet stands in for
  docker's socket and names the box as each container is created
- a process that still lands outside the box is named by the keeper's next run, and at the stop, with a warn. it is never
  refused, never struck
- a breach after the run ends the kept process at once, and the next rhachet run writes the strike. the third strike
  shuts the box and ends all in it
- a skill no budget reaches is still measured, and what it leaves alive is not ended (requirement 43)

amended by the wisher, 2026-12-29 (seeds S148, S150, S153, S155): a keeper is a skill, never a trigg; the call of an `invoke`
that starts a process is gone; its key is `keeper`.

## .clamp

owed.

## .proof

owed. acceptance tests: a keeper called once leaves its process alive past the call, inside its box; called again, it
finds what is up and starts no second one; a container made by `docker compose up -d --wait` lands in the box with no
line in its compose file; a kept process past its cap is ended, and the next run writes the strike; the third strike
shuts the box.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-28 (seeds
S108, S109; fulcrum F87); amended by the wisher, 2026-12-29 (seeds S148, S150, S153; fulcrum F112).
