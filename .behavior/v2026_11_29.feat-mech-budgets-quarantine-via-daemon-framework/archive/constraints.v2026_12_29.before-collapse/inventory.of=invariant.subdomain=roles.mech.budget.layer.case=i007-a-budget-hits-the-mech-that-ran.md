# i007 — a budget hits the mech that ran

## .statement

a run is known by its skill and the trigg that ran it. its budget, its retries, and "one run at a time" belong to its
entry, the one registered by a `source` and an `invoke`. an entry's `budget` narrows its own run only. `proc.width` is
the skill's, over every trigg and every caller, and no entry sets it. strikes and quarantine belong to the skill and the
trigg together, for all clones. record, strike, and quarantine land on that pair, for the cost of its own run only:
never on a caller for a keeper's work, never on a keeper for a caller's. a clone's own copy of a sock is struck and
quarantined for that clone alone.

## .baseline

- `skill://repo=ehmpathy/role=mechanic/skill=git.pull.digest` runs on `cron://PT1H` and on `sock://github.events`, and
  both entries call the keeper `github.client`. a cron run that waits 25s on a slow keeper breaches its own `time.wall`
  of 20s: the skill is struck on `cron://PT1H`; the sock, the keeper, and a call by hand are not
- `dev.server` is a keeper that caps `iron.ram.size` at `'GiB 1'`. the vite server it leaves alive grows past it: the
  kernel ends the kept process, and `dev.server` takes one strike on the trigg that started it. a skill that called
  `rhx dev.server` takes none
- three poison texts to `@:sub3` strike its copy of `phone.text` three times; that copy is quarantined, and a text to
  `@:sub4` still runs

## .boundary cases

- one skill on a cron and on a sock: two strike counts and two quarantines; each entry has its own budget
- two entries on one sock that invoke one skill with different params (`--kind review`, `--kind check`): a budget each,
  and they may run at once, within the skill's `proc.width`; they share their strikes and one quarantine, since both run
  one skill on one trigg
- two entries alike in `source` and `invoke`: refused where authored; the fix is a wider `filter`
- a quarantined cron: the sock that runs the same skill still runs; the reverse too
- two runs, one of each entry, at once: both run, each counted toward the role's `budget.sum`; rhachet never orders
  runs across two entries
- a skill that calls another through `rhx`: the callee runs in a node of its own below the caller's, so a cancel of the
  caller ends both; a refused callee is no strike on its caller
- a run that calls a keeper: the keeper's run, and what it leaves alive, pay on the keeper from its first instant; the
  caller never pays for them
- a keeper at three strikes: quarantined like any skill on a trigg. while it is quarantined, each call of it is refused,
  exit 2, and the caller is told, unstruck
- a keeper quarantined: a caller still runs under its own budget
- a caller quarantined, its keeper not: the kept process stays alive
- a clone that exits: its copies cease, and the exit runs a recorded `del` of each quarantine of its copies; a new clone
  starts clean
- the tree's copy of a sock: struck and quarantined once, for the tree

## .break paths

- a quarantine known by the trigg alone, so every skill on a cron stops together · a quarantine known by the skill alone,
  so a skill stops on every trigg · a caller charged for a keeper's work · a keeper's breach struck to the last caller
  seen · one clone's poison quarantines every clone of the role · a `proc.width` that two entries of one skill count
  apart

## .demo

`case=14` [t0] · `case=15` [t2] · `case=_` cells `frame.keep.breach`, `frame.keep.quarantined`
