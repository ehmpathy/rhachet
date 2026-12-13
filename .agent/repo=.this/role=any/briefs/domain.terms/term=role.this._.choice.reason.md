# domain.term.choice.reason: this (a `.this` role)

## .etymology

the on-disk namespace already names the concept: `repo=.this` beside `repo=<pkg>`. `getAllRepoThisRolesWithHooks`
and every role ref (`{ repo: '.this', role }`) use it. a second word for the same split forces a reader to map
one onto the other.

## .disputes

### dispute: native — raised 2026-10-19 — status: RESOLVED (keep `.this`)
- raised.by  = the wisher
- claim      = `native` had spread through a route's vision, fulcrums and a wish, and through a few comments,
               one cli error string and `getNativeRoleSlugs`
- counter    = it was never declared, it means naught a reader can find on disk, and it collides with `native`
               as in a native addon (`term=addon`)
- resolution = `.this` is the term; `native` is forbidden. extant code keeps it until disturbed, no sweep
