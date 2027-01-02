# howto.recover-when-rhachet-is-at-fault

a mech fault is sometimes rhachet's own, or its box's: a strike the skill did not earn, a marker that will not read, a
full event ledger, a box that cannot cap. each has a command. none of these faults ever blocks `rhx init`,
`rhx enroll`, or a brain's boot: those exit 0, skip what is broken, and name the fix.

## .1 a false strike

a skill is quarantined, yet its runs were cut short by the box and not by their own cost.

1. read what is set: `rhx roles mech quarantine get --skill git.repo.bundle`
2. read the runs that struck: `rhx roles mech ledger --since PT3H`. a strike on a run with a low figure and a kernel
   cause is rhachet's, or the box's
3. lift it: `rhx roles mech quarantine del --skill git.repo.bundle --trigg cron://PT1H --mode apply`
4. its strikes clear with the lift. the next runs are watched as ever

`get` and `del` pass a quarantined guard, so a clone can run both when each tool call is denied.
a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one: `del` that one.

## .2 a corrupt marker

a marker that will not parse reads as quarantined, since a marker that cannot be read is no proof of clear.

1. `rhx roles mech quarantine get` names the marker and says it cannot read it
2. `rhx roles mech quarantine del --skill <skill> --trigg <trigg> --mode apply` removes it, whatever its bytes
3. if `del` refuses, remove the file that `get` named, by hand. every marker sits under `~/.rhachet/quarantine/`

## .3 a full event ledger

`rhx set sock://github.events` exits 2 with `ledger full of unrun events`. the ledger keeps each unrun event, and
evicts only events that are done. so each is owed a run.

1. see what waits: `rhx get sock://github.events`; each unrun event shows `kept`
2. find why it did not run: `rhx roles mech quarantine get --skill <skill>`. lift a false one as in .1
3. drain them: `rhx init`, or the next event set into that copy. either runs every owed event, oldest first
4. if the skill is gone from the role, remove its entry: the runs it is owed drop, and the drop is recorded
5. a sender keeps its event and retries: a `set` whose `exid` was kept reads `repeat`, so it runs once

the cap is rhachet's own, `'MiB 10'` per copy, the same for every sock. a role that needs more reports it upstream.

## .4 an unwatched box

a box with no delegated cgroup (ci, a container, an ssh login) cannot cap a run. each run goes on with no limit,
its record says `unwatched`, one stderr line names the cause, and the stop names it once per turn. a quarantine marker
still refuses there.

1. see where the shell sits: `cat /proc/self/cgroup`. a run is capped only under `user@<uid>.service`; an ssh login sits
   beside it, in `session-<n>.scope`
2. move the seat, with no root: start it from tmux, or via `systemd-run --user --scope bash`
3. in ci or a container, accept it: runs are measured in the ledger, and no cap applies. no crons or tree socks
   install there; `rhx init --mechs crons` exits 0 and names the skip

on any other box, one cap may be beyond its kernel (a disk key on an old one). the skill runs, its other caps bind, its
record names that key, and the stop names it once per turn. drop the key, or accept it.

⇒ see also: `howto.declare-a-mech.md`, and `../domain=roles.mech.skills.keepers/define.keeper.md` for a process that
lands outside its keeper's box.
