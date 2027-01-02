# catalog.of=mech.kind=cron

a cron is a schedule: a trigg that invokes a skill at each tick. the os keeps the time; rhachet installs the timer and runs
the skill under watch. an invocation may never call an os scheduler itself.

**what starts an invocation:** an os timer (systemd `--user`; ubuntu only), written by `rhx init`. each tick is one short `rhx` process
of the cron's skill.
**who waits:** no one.
**lifetime:** one invocation per tick. no process of the cron lives between ticks, and rhachet keeps none for it.

## .the declaration

- `source`: the command that gets its ticks, `rhx get cron://<IsoDuration> --output echo`. rhachet takes the schedule from
  it and never runs it: the os timer wakes the cron
- `invoke`: one `rhx` call of a skill of the role, as typed in a terminal
- `budget`: optional, for this trigg only
- two triggs alike in `source` and `invoke` are refused where authored
- a cron has no `filter`
- the role's generated `mech.yml` lists it, with its `source`, `invoke`, and limits; a mod changes only its limits
  (`../domain=roles.mech.budget/define.mech-yml-layers.md`)

each invocation reads its tick on stdin, the very line its `source` prints:

```json
{ "exid": "2026-12-29T[time 2]", "kind": "tick", "body": null }
```

with no `--output`, the same command shows the schedule to a person:

```
🔭 get cron://PT1H
   ├─ last tick = 2026-12-29T[time 2]
   ├─ next tick = 2026-12-29T[time 3]
   └─ triggs
      └─ skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle · last ended, 12m ago · wall 1.2s
```

## .when to choose it

a cron is for a pulse, where the time is the point: a backup, a daily digest, a refresh before a known expiry. a cron that
checks an upstream for change is a poller; subscribe a sock to that upstream's stream instead
(`../domain=roles.mech.triggs/rule.forbid.mech.pollers.md`).

## .the rules

- a tick that comes while the last invocation lives starts no invocation. as that invocation ends, one record, `ticks-missed`, says how many ticks it passed,
  unstruck, and the next invocation is at the next tick: never two back to back. the os itself runs one instance of a unit at a time
- `ticks-missed` is also the word for those the box slept through. a tick that found no room, or a quarantine, did invoke its skill, so it is an
  `invocation` that was `refused`, and isn't run later
- the os serves one unit per worktree and trigg, so a slow trigg never costs a peer its tick; gone once no carrier is left. a carrier is the
  worktree's own roles, or any clone that is alive
- a tick changes no timer. one that finds no trigg, or no one alive who carries it, runs naught. an enroll or a clone's exit takes a timer away
  only where no one alive carries it; an init, where its role reads well and has no such trigg, too. so a role that can't be read for a moment, as in a package upgrade, keeps its
  timer, and its next tick with a trigg runs, and records how many went by. a trigg, a `mech.yml`, or the whole dir of a role of
  this repo's own that isn't in this checkout, as on an older commit, is proof to an init alone, and not to one in a rebase, a merge, a cherry-pick, a revert, or a bisect that git isn't done with
- an init adds and takes away the worktree's crons, never an enroll, nor an init while git is midway through one of those. an enroll adds only those of a role that its clone is the first here to carry
- a cron that is taken away and is back, or has its period edited, while its last invocation is alive misses each tick till that invocation ends
- a cron whose call was edited is the same cron: its next tick runs the call as it is now, with no init. one more of its skill and period waits for an init, as any new one
- a cron that is declared and not installed, one that was just fixed too, is named at each turn's stop, with `rhx init` as the fix, where this box can wake a cron. crons left out on purpose, by
  `rhx init --mechs -crons`, are named by no stop: each enroll, exit, upgrade, and bare init leaves them out too, and that init says so, till one that names crons. a later `--mechs -socks` leaves out both
- an invocation with no `time.wall` that is alive past its next tick, and past 10 minutes, is named at each turn's stop: since when, how many ticks went by, and the cure: a
  `time.wall` for its skill, then `rhx init`, which gives that invocation the wall too: it ends with all it started as that runs out, at a time the init says, unstruck. so too the invocation of a cron that was taken out since it hung. one with a `time.wall` is never named. `rhx get cron://<IsoDuration>` shows an invocation that is alive, beside the last that ended
- a cron is the worktree's, whoever carries it: it runs once per tick, never once per clone, and is told of no clone. an invocation that serves a
  clone finds whom in what it reads
- what the skill prints is in the user's own systemd journal. `rhx get cron://<IsoDuration>` shows how each last invocation ended, and the command
  that prints what it wrote, `rhx roles mech ledger --invocation <invocation>`
- three strikes quarantine a skill on a cron, in its worktree, within one hour, or within three ticks of the cron where that
  is longer. an hourly cron strikes out in three hours. each strike before that is told at the next stop of a clone that carries the role, once
- installed and removed with its role, as a hook is; no verb sets or dels a cron at runtime. quarantine is its only brake
- a box with no supported timer (a container, ci) gets no timer: `rhx init` skips crons with the reason and fix named, exit
  0, with or without `--mechs crons` (`../domain=roles.mech/define.who-a-fault-blocks.md`)
- the role owns no timer: a `while sleep` loop dies at its invocation's exit, and an os scheduler call is refused
- a cron may invoke a keeper, as any skill: each tick runs it, and it finds what is up. its skill may talk to a live process
  of a keeper, or set an event into a sock

## .the address

`cron://<IsoDuration>`, one duration, counted from one fixed Monday, 1970-01-05 at midnight UTC.

| you want | write |
|---|---|
| each 20 minutes | `cron://PT20M` |
| each 3 hours | `cron://PT3H` |
| each day, at midnight UTC | `cron://P1D` |
| each week, on Monday | `cron://P1W` |

- every box ticks at the same instants, whenever its role was installed
- the count starts from that one Monday everywhere, so `P2D` or `PT7H` stays its true length across a week's end, and every
  box agrees on each tick
- `P1M` and `P1Y` are refused: a month and a year vary in length
- a period is whole minutes, one at least, so `PT30S` is refused. it is written one way: `PT60M` is refused, and `PT1H` named
- a tick at a set hour of your own timezone has no address yet

## .its budget

the skill's, per invocation, save each key the cron sets for itself. never `proc.width`: a cron runs one at a time, always. an invocation
that waits on a kept process pays for its own wait; the keeper's budget covers the process.

## .example

```ts
// the role's build, in its `mech`: one daily digest of every open pr, read at the start of work
triggs: {
  cron: [
    {
      source: 'rhx get cron://P1D --output echo',
      invoke: 'rhx git.pull.digest',
      budget: {
        time: {
          wall: 'PT20S',
        },
      },
    },
  ],
},
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
