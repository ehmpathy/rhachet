# define.keeper

a keeper is a skill that leaves a process alive on purpose. it is a skill, never a trigg: it is called as any skill is
(`rhx use.testdb`), it runs, and it exits. what it leaves alive is its **kept process**.

**what starts it:** any caller of the skill: a human, a clone, a hook, a cron, or another skill.
**who waits:** the caller, for the run alone. the kept process is waited on by no one.
**lifetime:** the run is short. the kept process lives until it exits, is ended, or its role is removed.

## .the declaration

in the role's build, under `skills`:

```ts
skills: {
  'use.testdb': {
    keeper: {
      reason: 'tests in later turns share one postgres',
    },
    budget: {
      time: {
        wall: 'PT2M',
      },
      iron: {
        cpu: {
          rate: 'CORE 1',
        },
        ram: {
          size: 'GiB 1',
        },
      },
      proc: {
        depth: 'TASK 256',
      },
    },
  },
},
```

the role's generated `mech.yml` lists it the same way, under `skills:`:

```yaml
skills:
  use.testdb:
    keeper:
      reason: tests in later turns share one postgres
    budget:
      time:
        wall: 'PT2M'
      iron:
        cpu:
          rate: 'CORE 1'
        ram:
          size: 'GiB 1'
      proc:
        depth: 'TASK 256'
```

- `keeper` has one key, `reason`, and it is required: why a process must stay up, in words a human reads at boot. a keeper
  with no reason fails its package's build; in a `repo=.this` role the `keeper` key is ignored, so what
  the skill leaves is an orphan, and the stop names it
- the skill's file is written as any shell command is: `npm run dev &`, or `docker compose up -d --wait`. no wrapper,
  no `nohup`
- a second call runs the skill again, so the skill finds what is already up, as `up -d` does
- a hook on `hook://brain.onBoot` may invoke the keeper to start its process at each boot: the hook is the trigg, and
  the keeper is its skill

## .one budget

a keeper has one budget, and no budget apart for its kept process.

| key | caps |
|---|---|
| `time.*` | the run alone: it totals the run, and ends with it |
| `iron.*` | the run and the kept process, together |
| `proc.depth` | the run and the kept process, together |

- a run past `time.wall` is cancelled and struck, as any skill is
- a keeper that writes a log wants `iron.disk.size`: past it, the kept process is ended and the keeper struck

## .its box

rhachet makes one box (a systemd slice) per keeper, per worktree, with the same name each time. the box is capped before
the run starts. the run is inside it, and so is each process the run leaves.

- params make no second box: `dev.server --app web` and `dev.server --app admin` share one
- a call while the kept process lives runs the skill again, inside the same box
- `rhx init` ends the box of a role, or of a worktree, that is gone

### a container lands in the box with no line from its author

docker is one example of an engine whose daemon, not the run, starts a process. docker's own daemon would start a
container outside the box. so for the length of a keeper's run, rhachet stands in for docker's socket (`DOCKER_HOST`) and
names the box as each container is created.

- the compose file needs no `cgroup_parent`, and the skill needs no flag. `docker compose up -d --wait` is the whole
  skill
- it needs no root. proven by `rhx mech.container.probe`, way 2
- the design is general: docker is one engine it fits, and no kind of keeper is made for it

### a process that lands outside the box

a process that still lands outside (another engine, a skill that names docker's socket itself, `npm run start:testdb`
called with no `rhx`, before any keeper made it) is named by the keeper's next run, which finds its box empty or a
container outside it, and then at that seat's stop. it is a warn: never refused, never struck. until that run, rhachet
knows naught of it.

## .a breach after the run

the kernel ends the kept process at once when the box passes a cap, and no rhachet process is alive to see it. the next
rhachet run reads the count off the box and writes the strike, on the keeper and on the trigg that started it. how the
count outlives the process is the blueprint's to probe.

- **the third strike** shuts the box, then ends all in it, so a process with `restart: always` starts none there
- `rhx roles mech quarantine del --skill <keeper> --mode apply` opens the box
- a keeper no budget reaches is still measured, never struck, and its kept process is not ended (requirement 43)
- on a box with no delegated cgroup, the keeper runs unwatched, with a warn (requirement 44); it is never refused. so too
  for one key the box cannot keep: its other caps bind, and the warn names that key

## .the verbs

```
rhx roles skills keepers get                  # each keeper, its reason, what it uses against its caps
rhx roles skills keepers del --skill <keeper> # ends its kept process
```

- each keeper is named at boot, at stop, and in `statistics`, with its reason
- a kept process that calls `rhx <skill>` starts a run of its own, with its own budget and strikes
- `rhx init` ends the kept processes of a role or a worktree that is gone

## .when to choose it

choose a keeper when work needs a warm process between runs: a dev server, a browser session, a test database, a
publisher that keeps an upstream's live feed open and sets each event into a sock
(`../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`).

| the work is | choose |
|---|---|
| a pulse, where the time is the point | a cron |
| an event from a stream | a sock |
| a process that must stay warm between runs | a keeper |

a keeper never waits on a clock (a cron does) nor on an event (a sock does): the os wakes those.

## .what it does not cover

- an event or a clock that starts it: only a call does
- a process that lands outside its box (named, never refused)
- `iron.disk.*` on a container: those limits ride the run's own processes, and docker's daemon starts the container's
- an os scheduler: a run that calls one is refused, and the refusal names a cron as the fix
- the keyrack daemon: it is rhachet's own. it has no budget, takes no strike, and is never ended as an orphan, even where
  a run's `rhx keyrack unlock` was what started it. a role declares naught for it

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
