# S7: `prepare:rhachet` is a bare `rhx init`

## .said

> prepare:rhachet should be eliminated now that we have .agent/.actors/actor.yml, no? isnt that the vestigial prepare:rhachet's only purpose? is to init those same roles in the default actor?
> i.e., now prepare:rhachet can just be `rhx init` which will boot the default actor

## .settled

the role list in `prepare:rhachet` duplicates the repo actor's record, so it goes. `prepare:rhachet` is a
bare `rhx init`: init reads the record, links the package roles it names, and boots the repo actor. the
record is the one list of roles, tracked, written only by init.

## .landed

- `1.vision.yield.md`
- `.agent/repo=.this/role=any/briefs/behavior/inventory.of=requirements.case=1.init-removal-drops-from-prepare.md` — amended
