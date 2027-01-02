# catalog.of=mech.kind=cron

a cron is a schedule: a trigg that invokes a skill at each tick. the os keeps the time; rhachet
installs the timer and runs the skill under watch. a run may never call an os scheduler itself.

**what starts a run:** an os timer (systemd `--user`; ubuntu only), written by
`rhx init`. each tick is one short `rhx` run of the cron's skill.
**who waits:** no one.
**lifetime:** one run per tick. no process of the cron lives between ticks, and rhachet keeps none for it.

## .the declaration

in the role's build, under `triggs`:

```ts
triggs: {
  cron: [
    {
      source: 'rhx get cron://PT1H --output echo',
      invoke: 'rhx git.repo.bundle',
    },
  ],
},
```

- `source`: the command that gets its ticks. rhachet takes the schedule from it and never runs it: the os timer
  wakes the cron
- `invoke`: one `rhx` call of a skill of the role, as typed in a terminal
- two entries alike in `source` and `invoke` are refused where authored

each run reads its tick on stdin, the very line its `source` prints:

```json
{ "exid": "2026-12-29T[time 2]", "kind": "tick", "body": null }
```

with no `--output`, the same command shows the schedule to a person:

```
🔭 get cron://PT1H
   ├─ last tick = 2026-12-29T[time 2]
   ├─ next tick = 2026-12-29T[time 3]
   └─ runs
      └─ skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle · ran · 1.2s wall
```

## .the address

`cron://<IsoDuration>`, one duration, counted from one fixed Monday, [time 1] UTC.

| you want | write |
|---|---|
| each 20 minutes | `cron://PT20M` |
| each 3 hours | `cron://PT3H` |
| each day, at midnight UTC | `cron://P1D` |
| each week, on Monday | `cron://P1W` |

- every box ticks at the same instants, whenever its role was installed
- the count starts from that one Monday everywhere, so `P2D` or `PT7H` stays its true length across a week's end, and
  every box agrees on each tick
- `P1M` and `P1Y` are refused: a month and a year vary in length
- a tick at a set hour of your own timezone has no address yet (F102)

## .when to choose it

a cron is for a pulse, where the time is the point: a backup, a daily digest, a refresh before a
known expiry. a cron that checks an upstream for change is a poller; subscribe a sock to that
upstream's stream instead (`../domain=roles.mech.triggs/rule.forbid.mech.pollers.md`).

the role's generated `mech.yml` lists it, with its `source`, `invoke`, and limits; a consumer's mod
changes only its limits (`../domain=roles.mech/catalog.of=mech._.md`).

## .the rules

- a tick that comes while the last run lives starts no run; it is recorded `skipped`, unstruck. the
  lock that enforces it lives on disk. `skipped` is the word for that tick alone: a run a gate turns away is `refused`,
  and a marker write alone is `quarantined`
- the os serves one unit per worktree and address, shared by every role and clone on that cron, and gone once no
  carrier is left
- three strikes quarantine a skill on a cron, in its worktree, within one hour, or within three ticks of the cron where that is
  longer; no key sets it. an hourly cron strikes out in three hours
- installed and removed with its role, as a hook is; no verb sets or dels a cron at runtime.
  quarantine is its only brake
- a box with no supported timer (a container, ci) gets no timer: `rhx init` skips crons with the reason and fix named, exit 0, with or without `--mechs crons`
  (`rule.forbid.blocks-on-enrollment`)
- the role owns no timer: a `while sleep` loop dies at its run's exit, and an os scheduler call is
  refused
- a cron may invoke a keeper, as any skill: each tick runs it, and it finds what is up. its skill
  may talk to a live process of a keeper, or set an event into a sock

## .budget

the skill's budget, per run, save each key the cron sets for itself. never `proc.width`: a cron runs
one at a time, always. a run that waits on a kept process pays for its own wait; the keeper's budget covers the
process.

## .example

```ts
// the role's build
triggs: {
  cron: [
    // one daily digest of every open pr, read at the start of work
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

```yaml
# the role's mech.yml — generated
triggs:
  cron:
    - source: rhx get cron://P1D --output echo
      invoke: rhx git.pull.digest
      budget:
        time:
          wall: 'PT20S'
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
