# S1: the repo actor's `actor.json` registers the ambient set

## .said

> doesnt our [placeholder] ambient clone's `rhx init actor.json` registration eliminate the boot.yml ambient need? i.e., the ambient actors actor.json already says which roles are booted ambient

## .settled

- no `boot.yml` ambient flag. the ambient set is visible where it already lands: the repo actor's
  `actor.json`, which `rhx init` converges to the set its `boot.md` renders
- the record stays a record: `actor.json` is host-local and gitignored, so the rule that derives the set
  (`NATIVE_ROLES_AMBIENT`) stays in code, and the record is written from it, never read back as its source

## .landed

- `.fulcrums/inventory.of=fulcrums.case=F1-ambient-set-is-the-tracked-record.md`
