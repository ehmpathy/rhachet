# define.invariant.repo-actor-record-is-written-only-by-init

## .what

the repo actor's record, `.agent/.actors/actor.via.repo=ambient/actor.json`, is mutated by `rhx init` and
by no other path — no human hand-edit, no enroll, no other command.

## .kind

nurture. the record is tracked, and a tracked file with one writer cannot drift between its writers.

## .invariant

```
write(actor.via.repo=ambient/actor.json) ⟹ caller = rhx init (incl. upgrade, which runs init)
```

a human changes the ambient roles through `rhx init --roles …`, never through an editor.

## .why

- the record IS the ambient roleset (`term=ambient`); every reader trusts it, so its content must come
  from the one operation that validates it against the linked roles
- a second writer (enroll wrote it whole on every bare `claude`) lets two paths disagree on the tracked file
- a hand-edit skips validation: a typo would name a role that does not exist

## .scope

- the repo actor only. a hash, slug or delta actor's record is host-local and ignored
- a read is unrestricted: enroll, the boot render, the hook sync and `rhx actor list` all read it
- enroll may write the record only where it is absent, and only with the seed init would write

## .consequence

since only init writes it, a record entry that names no linked role is init's own stale entry (a role dir
since deleted), never a human's typo — init drops it and names the drop in its report.

## .what would overturn it

a need for a second writer that cannot route through `rhx init` — none known.

## .enforcement

- a code path other than init that writes the repo actor's record (beyond the absent-only seed) = blocker
- a doc or error that tells a human to edit the record by hand = blocker
