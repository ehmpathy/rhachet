# F274 — an `actors.yml` that can't be read is told of at each stop, and still refuses an init

- **fork**: with an `actors.yml`, it says who carries what. on main, a typo in it stops `rhx init` and `rhx enroll`, exit 2, before their first write, and main's own acceptance tests pin that text. the wisher's word is that no init and no enroll is ever blocked. my text had an init run on through such a typo, which main
  doesn't allow, and no one was told that the tree's crons had stopped
  - (a) lift the refusal here: an init with no word on who the actors are. it would guess, or skip each actor
  - (b) leave it, and tell of the typo at each stop of a clone that is up
- **taken**: (b), and **the wisher is to be asked** whether (a) is wanted
  - why not (a) alone: main's tests for it are a requirement someone wrote down, and only the wisher amends one; and with no list of actors there is no actor to enroll
  - the typo is a fault with its line, from the flat file as any other. the clone at work mends it, and needs no init for that
  - a guard that broke lets an edit of that file pass while it is at fault, or the install that brings an actor's package back: with init refused, a conflict in it mid-rebase would else lock the clone out of its own rebase
  - `getAllRolesOfTree` gives the roles, or the fault that hides them with its one cure, and never a throw: a mend of the file, or this repo's install where an actor's package isn't there. each entry of the tree is then `unseen`: its unit and what it owes stay, and it runs naught
  - it lists a declared role that isn't linked too, so that one alone is out of view, and its peers run
  - while git is midway, `setActorsManifestConverged` unlinks no role
- **the rung**: reuse, of main's reader and of the fault notice; constrain, for the unlink
- **amends**: F142, F198, F269, F270
- **rework**: clean · **revoke**: two-way
- **confidence**: 80%
- **where**: blueprint, contracts 5, 13 and 16, codepath f, the repairs table; matrix 8; `[i020]`
- **verdict**: best-guessed 2026-12-30, from a peer review; ruled 2026-12-30: (b) for now, and (a) is a followup, `.dream/v2026_12_30.fix.a-broken-actors-yml-stops-an-init-and-an-enroll.md`
