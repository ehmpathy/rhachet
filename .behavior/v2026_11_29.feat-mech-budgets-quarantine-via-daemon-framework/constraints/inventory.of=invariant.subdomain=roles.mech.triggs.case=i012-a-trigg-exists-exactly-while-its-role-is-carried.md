# i012 — a trigg exists exactly while its role is carried

## .statement

a hook, cron, or sock exists exactly while a live actor carries a role that declares it. the repo actor's entries are the
tree's, which is everyone's; a clone's actor's entries are that clone's, while it is live. a clone is **live** while its brain runs, with a socket
or with none: LIVE or DEAF, never DEAD (F203). a role never says which: who
carries it decides. naught sets or removes a trigg at runtime; quarantine is its only brake. the os unit of a cron or a sock
exists while anyone carries it: the tree, or any clone that is live. a clone's own units are there once it is up, and gone as it ends, in every
mode of enroll. a cron is the tree's, whoever carries it: it runs once per tick, never once
per clone, and is told of no clone (F192). a set for a clone that is not live, or whose actor has no entry on the
stream, is refused, and names the clones that could take it.

## .baseline

- `rhx init --roles gitwatch` installs the entries of `github.events` and the cron that drains it, and the unit of the
  stream; `rhx init --roles -gitwatch` removes the three
- only the clone `@:dir1` carries the role that declares `crew.idle`. a set for `@:dir1` reads `kept`; a set with no
  clone is refused, exit 2, with `@:dir1` named

## .boundary cases

- a second `rhx init` with no change: a no-op
- one cron or sock address carried by two roles: one os unit serves both, gone once no carrier is left
- two clones of one actor, and one exits: the units they share stay, till the other exits too (F192)
- one clone alone, enrolled with `--async`, whose role is the only one with a cron and a sock: both are there after the enroll, and gone after its exit (F203)
- a clone enrolled with no socket: its crons and socks are there as any other clone's
- a clone or its host ended by `kill -9`: its entries are gone. a unit left behind runs naught at each wake, till the next init, enroll, or exit here removes it (F216)
- a role that is carried and can't be read for a while (its package mid-upgrade, a typo): it is no removed role. each trigg stays: a cron or a sock runs naught meanwhile, with what it owes kept (F216); a hook runs as it last was (F230)
- a trigg declared since the last `rhx init`, or one whose fault was just fixed: not there yet, and each turn's stop of a clone that carries it says to run `rhx init`, till it is (F217)
- a cron or a sock whose call was edited: the same trigg. its next wake runs the call as it is now, for what it owed too, and no init is asked for (F272). one more of a sock's skill and filter that is new or edited too, before an init: no one can say which it is, so each waits for one (F279). of two such crons one runs, and the other is not yet there (F280)
- a sock whose filter was edited: the new filter is declared and not yet there, so each turn's stop says the same; what comes meanwhile is `kept`, and judged once it is (F276)
- a hook whose call was edited: the edited one is declared and not yet there, so each turn's stop says the same, and the one last installed runs meanwhile
- a kind left out by `rhx init --mechs -crons`: absent on purpose, after a later enroll, install, upgrade, or bare `rhx init` too, and no stop speaks of it; only an init that names it installs it again (F217, F225). `--mechs -socks` after it leaves out both
- a trigg the repo's `.agent/budget.mech.yml` forbids: as if no role declared an entry there. the next `rhx init` takes each one away and counts them, each guard by name; till then each turn's
  stop asks for it, and a cron or a sock there runs naught. a role that can't be read keeps what it had, and an event owed reads `failed`, and is told (F297)
- a role whose `mech.yml` is not there: an init takes that as the word that its triggs are gone; an enroll or an exit doesn't, since a rebase may pause there, so each stays (F229)
- a role of this repo's own whose whole dir is not there, as on a commit from before it was added: the same. its triggs, its guard among them, stay through an enroll and an exit; a wake of it runs naught; an event set for it is kept; and all of it goes on once the
  checkout is back, with no init (F261)
- one cron or sock entry that is not in a `mech.yml` that is there, as on a commit from before that entry: the same (F266). a hook is as
  its role declares it, at an enroll too; one that went so is named at the next stop, once the checkout is back
- an init in a rebase, a merge, a cherry-pick, a revert, or a bisect that git isn't done with, as an install's `prepare` is: no cron, sock, owed event, or keeper goes only since it is out of view, and the init says what it left. an init after it takes away what was meant to go (F269). nor does it add a cron or a sock of the tree's: one that the branch took out stays out (F277). hooks are as that commit declares them
- an enroll or an exit adds no cron or sock of the tree's either, on any checkout: only a clone that is the first here to carry a role has that role's added (F277)
- an entry taken out, or a clone that exits, as an event waits for room: that event never runs, and reads `failed` (F284)
- a plain checkout of an older commit, that has an entry the branch took out and lacks a newer one: the stop names both ways out, since an init there would install the first and retire the second (F285)
- a repo with an `actors.yml`: the tree carries the roles of its `ambient:` actor alone. a role off that list since the last init, or a file that won't parse: its entries stay till an init (F270)
- an event set for a clone at once after its enroll: `kept`, though its unit came a moment later
- a worktree deleted: its triggs are reaped by the next `rhx init` anywhere in the repo
- a role or an entry removed with events not yet run: `[i018]`
- a box with no user timer (ci, a container): hooks install; crons and socks, a clone's too, are named with the fix, exit 0
  (`a003`), and no stop asks for an init that can't help (F229)

## .break paths

- a trigg left by a removed role, which fires a skill that is gone · a trigg started by a skill at runtime · an event kept
  for a recipient no actor carries · a stale socket that blocks a fresh one · units worked out before the new clone counts as alive · a role that can't be read taken for one that is gone · a trigg that is
  declared, never installed, and told of to no one

## .demo

`case=14` · `case=15` [t0]
