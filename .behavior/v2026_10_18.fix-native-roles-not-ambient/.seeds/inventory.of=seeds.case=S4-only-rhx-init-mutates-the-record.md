# S4: only `rhx init` mutates the repo actor record

## .said

> no human edits that by hand. rhx init is the only way thats mutated.
> thats an invariant

## .settled

the repo actor's `actor.json` is written by `rhx init` alone. a human changes the ambient roles through
`rhx init --roles …`, never by hand.

## .landed

- `.agent/repo=.this/role=any/briefs/define.invariant.repo-actor-record-is-written-only-by-init.md`
