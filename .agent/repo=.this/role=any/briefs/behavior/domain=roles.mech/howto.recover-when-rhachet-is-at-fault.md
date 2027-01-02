# howto.recover-when-rhachet-is-at-fault

a mech fault is sometimes rhachet's own, or its box's: a strike the skill did not earn, a marker that will not read, a
full event ledger, a box that cannot limit. each has a command. none of these faults ever blocks `rhx init`,
`rhx enroll`, or a brain's boot: those exit 0, skip what is broken, and name the fix.

## .1 a false strike

a skill is quarantined, yet its invocations were cut short by the box and not by their own cost.

1. read what is set: `rhx roles mech quarantine get --skill git.repo.bundle`
2. read the invocations that struck: `rhx roles mech ledger --since PT3H`. a strike on an invocation with a low figure and a kernel
   cause is rhachet's, or the box's
3. lift it: `rhx roles mech quarantine del --skill git.repo.bundle --trigg cron://PT1H --mode apply`
4. its strikes clear with the lift. the next invocations are watched as ever

`get` and `del` pass a quarantined guard, so a clone can run both when each tool call is denied. where the guard itself is broken, a lift
alone lasts one call, so mend it too: a read of its role's files, and an edit of its own files, of its role's mod, or of
`.agent/budget.mech.yml`, pass it as well, and the denial names each. a guard that someone quarantined by hand is not broken: `get`, `del`, and
`rhx roles mech cost` alone pass it.
a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one: `del` that one.

## .2 a corrupt marker

a marker that will not parse reads as quarantined, since a marker that cannot be read is no proof of clear.

1. `rhx roles mech quarantine get` names the marker and says it cannot read it
2. `rhx roles mech quarantine del --skill <skill> --trigg <trigg> --mode apply` removes it, whatever its bytes
3. if `del` refuses, remove the file that `get` named, by hand. a worktree's sit in it, under `.agent/.cache/repo=rhachet/skill=mech/quarantine/`; the whole grove's under `~/.rhachet/quarantine/`

## .3 a full event ledger

`rhx set sock://github.events` exits 2, and says that the events that wait there have `MiB 10`, all that they may. the ledger keeps each unrun event, and
evicts only events that are done. so each is owed an invocation.

1. see what waits: `rhx get sock://github.events`; each unrun event shows `kept`
2. find why it did not run: `rhx roles mech quarantine get --skill <skill>`. lift a false one as in .1
3. see whether an invocation is stuck: `rhx get sock://github.events` shows one that is alive, and since when. write a `time.wall` for its skill, then
   `rhx init`: that ends it, with all it started and with no strike, once it is past the wall. read what any invocation printed with `rhx roles mech ledger --invocation <invocation>`
4. drain them: `rhx init`, an enroll, a `quarantine del`, or the next event set into that sock. each runs every owed event, oldest first
5. if the skill is gone from the role, remove its trigg and run `rhx init`: each event it is owed reads `failed`, `trigg-gone`, so the ledger may evict it. drop them
   with `rhx del sock://github.events --status failed`
6. a sender keeps its event and retries: a `set` whose `exid` was kept reads `repeat`, so it runs once

the limit is rhachet's own, `'MiB 10'` per stream, the same for every sock. a role that needs more reports it upstream.

## .4 an unwatched box

a box with no delegated cgroup (ci, a container, an ssh login) cannot limit an invocation. each invocation goes on with no limit,
and its record says `unwatched`. where a budget reaches the invocation, one stderr line names the cause, and the next stop, or a boot before
it, names it once more; where none does, naught is said. a quarantine marker still refuses there.

1. see where the shell sits: `cat /proc/self/cgroup`. an invocation is limited only under `user@<uid>.service`; an ssh login sits
   beside it, in `session-<n>.scope`
2. move the seat, with no root: start it from tmux, or via `systemd-run --user --scope bash`
3. in ci or a container, accept it: invocations are measured in the ledger, and no limit applies. no crons or tree socks
   install there; `rhx init --mechs crons` exits 0 and names the skip

on any other box, one limit may be beyond its kernel (a disk key on an old one). the skill runs, its other limits bind, its
record names that key, and the next stop, or a boot before it, names it once. drop the key, or accept it.

⇒ see also: `howto.declare-a-mech.md`, and `../domain=roles.mech.skills.keepers/define.keeper.md` for a process that
lands outside its keeper's box.
