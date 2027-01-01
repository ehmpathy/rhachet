# i006 — a cost lands on the skill and the trigg that ran it

## .statement

record, strike, and quarantine land on one pair, the skill and the trigg that ran it, for the cost of its own invocation only:
never on an invoker for its invokee's work, never on an invokee for its invoker's. what belongs to which:

| belongs to | what |
|---|---|
| a skill and the address that ran it, in one worktree, for all its clones | strikes, quarantine, the count against `proc.width` (F302) |
| one declared trigg (its `source` and `invoke`) | its budget, its retries, one invocation at a time |
| a skill | the value of its `proc.width`, the same on each trigg |
| an event set for one clone | strikes and quarantine of that clone alone |

## .baseline

- `git.pull.digest` runs on `cron://PT1H` and on `sock://github.events`, and both call the keeper `github.client`. a cron
  invocation that waits on a slow keeper breaches its own `time.wall`: the skill is struck on `cron://PT1H`; the sock, the
  keeper, and a call by hand are not
- three poison texts to `@:sub3` quarantine `phone.text` for `@:sub3` alone; a text to `@:sub4` still runs

## .boundary cases

- two triggs on one sock that invoke one skill with other params: a budget each, one strike count and one quarantine
- a skill that calls another through `rhx`: the invokee's node sits below the invoker's, so a cancel of the invoker ends
  both; a refused invokee is no strike on its invoker (F118)
- a keeper's kept process past its limits: the strike is the keeper's, on the trigg that found its box empty and filled it; an invoker
  that found it up takes none (F170)
- a keeper quarantined: each call of it is refused, exit 2, and the invoker goes on, unstruck
- an invoker quarantined, its keeper not: the kept process stays alive
- a skill starts a program that a tool of the box moves to a place of its own, as one does with each jest run: still
  the skill's own cost, workers and all (F385)

## .break paths

- a quarantine known by the trigg alone, so every skill on a cron stops · a quarantine known by the skill alone, so it
  stops on every trigg · one branch's defect that stops the skill in every worktree · an invoker charged for a keeper's work · one clone's poison that quarantines every clone

## .demo

`case=14` [t0] · `case=15` [t2] · `case=_` cells `frame.keep.breach`, `frame.keep.quarantined`
