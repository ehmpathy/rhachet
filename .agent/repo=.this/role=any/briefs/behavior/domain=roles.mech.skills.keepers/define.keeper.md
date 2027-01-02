# define.keeper

a keeper is a skill that leaves a process alive on purpose. it is a skill, never a trigg: it is invoked as any skill is
(`rhx use.testdb`), it runs, and it exits. what it leaves alive is its **kept process**.

**what starts it:** any invoker of the skill: a human, a clone, a hook, a cron, or another skill.
**who waits:** the invoker, for the invocation alone. the kept process is waited on by no one.
**lifetime:** the invocation is short. the kept process lives until it exits, is ended, or its role is removed.

## .the declaration

- the key is `keeper`, under `skills`, in the `mech` of the role's build and in `mech.yml`. it has one key, `reason`, and it is required:
  why a process must stay up, in words a human reads at boot
- a keeper with no `reason` fails its package's build. in a `repo=.this` role only the `keeper` key is ignored, so what a
  new one leaves is an orphan, and the stop names the absent reason (`../domain=roles.mech/define.who-a-fault-blocks.md`)
- a skill that was a keeper here stays one while its word can't be read: a typo in its role's file, or in a mod of it, never ends what it kept, nor strikes it
- a consumer may say it of a package's skill, in a mod of that role: the same key, the same `reason`, beside its budgets. so a skill
  that leaves a daemon and doesn't say so yet is cured with no wait on its package's release. a mod can't take a keeper away
  (`.a package's skill that leaves a process`)
- the skill's file is written as any shell command is: `npm run dev &`, or `docker compose up -d --wait`. no wrapper, no
  `nohup`
- a second call runs the skill again, so the skill finds what is already up, as `up -d` does
- a hook on `hook://brain.onBoot` may invoke the keeper to start its process at each boot: the hook is the trigg, and the
  keeper is its skill

## .when to choose it

choose a keeper when work needs a warm process between invocations: a dev server, a browser session, a test database, or a
publisher that keeps an upstream's live feed open and sets each event into a sock
(`../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`).

| the work is | choose |
|---|---|
| a pulse, where the time is the point | a cron |
| an event from a stream | a sock |
| a process that must stay warm between invocations | a keeper |

a keeper never waits on a clock (a cron does) nor on an event (a sock does): the os wakes those. a `reason` that says "it
polls on a clock" or "it listens for local events" names a cron or a sock, not a keeper
(`../domain=roles.mech.triggs/rule.forbid.mech.daemons.md`).

## .a package's skill that leaves a process

once this repo writes `.agent/budget.mech.yml`, a budget reaches every skill, so what a package's skill leaves alive is ended, and the
skill struck on `orphan`. `git.commit.set --push` leaves the watch on the pull, and `browser.start` a browser. three in an hour quarantine it.

1. before you write that file, run `rhx roles mech cost`: it calls out each skill that left a process, says which program, and prints the mod below
2. where you didn't, the first strike's message says the same, and two strikes are left. its invoker reads it; where a hook, a cron, or a sock ran the skill, the next stop tells it,
   once; a stop hook's, that same stop. no stop speaks of it before that
3. where the process isn't meant to live on, mend the skill. for one that is, write the mod:

```yaml
# .agent/repo=.mods/role=mechanic/mech.yml
skills:
  git.commit.set:
    keeper:
      reason: its push leaves a watch on the pull
```

the next invocation is under it, for a hook once `rhx init` has run: the process lives in a keeper's box, under that skill's budget, and boot and stop name it. a hook that is a plain command and leaves a process is named the same way, by the address `rhx roles mech cost` prints, `shell://…`, in place of the skill's name.

## .the rules

- each keeper is named at boot, at stop, and in `statistics`, with its reason
- `rhx roles skills keepers get` lists each keeper, its reason, and what it uses against its limits;
  `rhx roles skills keepers del --skill <keeper>` ends its kept process, and shuts its box till that keeper is run again. so a container with `restart: always` stays down, and a bare `docker start` of it is refused meanwhile
- `rhx init` does the same for a role or a worktree that is gone, never for a role that can't be read for now, and prints the `docker rm -f` for each container that is left
- a kept process that calls `rhx <skill>` starts an invocation of its own, with its own budget and strikes
- what a keeper, and its kept process after it, says on stderr goes to the user's own systemd journal, so no file grows unseen. an invocation that
  ends with a bad exit still shows its invoker the last of it. one skill that prints without end can hide another's words there for some
  30 seconds, so no strike rests on them, and no guard runs as a keeper: where a hook that can deny calls the skill, it only judges, and what it leaves is ended. read an invocation's words
  with `rhx roles mech ledger --invocation <invocation>`
- a keeper that runs as a stop hook refuses a stop by exit 2, never by json alone: an exit always lands, and words may not
- an event or a clock never starts a keeper: only a call does
- the keyrack daemon is rhachet's own: it has no budget and no box, takes no strike, is never quarantined, and is never
  ended as an orphan, even where an invocation's `rhx keyrack unlock` started it. a role declares naught for it

## .its box

rhachet makes one box (a systemd slice) per keeper, per worktree, with the same name each time. the box is limited before
the invocation starts. the invocation is inside it, and so is each process the invocation leaves.

- params make no second box: `dev.server --app web` and `dev.server --app admin` share one
- a call while the kept process lives runs the skill again, inside the same box
- a ctrl-c ends that invocation, and never what the box keeps up, whether or not a budget reaches the skill. to end that, `rhx roles skills keepers del`
- **the skill's own budget sizes it**, with its role's and the repo's defaults and maximums. a budget on one trigg, its own or the repo's limit, binds that invocation by its `time.*` alone, or a small
  limit on one event would end what the others keep up. a trigg's other keys are ignored there, and named. a hook that can deny a call runs outside the box, so each key binds it

### a container lands in the box with no line from its author

docker's own daemon, not the invocation, starts a container, so it would land outside the box. so for the length of a keeper's invocation,
rhachet stands in for docker's socket (`DOCKER_HOST`) and names the box as each container is created.

- the compose file needs no `cgroup_parent`, and the skill needs no flag. `docker compose up -d --wait` is the whole skill
- it needs no root. proven by `blackbox/cli/roles.skills.keepers.acceptance.test.ts`, on a real docker
- no process of rhachet's own is ever in the box, whoever calls the keeper, so its budget is for its own work alone
- the design is general: docker is one **engine**, a program that starts processes on a skill's behalf. it has the one adapter so far, and no kind of keeper is made for it
- the stand-in ends with the invocation, and is outside the box, so it spends none of the keeper's budget. a kept process still has its `DOCKER_HOST`, where no one listens any more: one that calls docker later sets its own, `unix://$XDG_RUNTIME_DIR/docker.sock`

### a process that lands outside the box

a process that still lands outside (an engine with no adapter, a skill that names docker's socket itself, `npm run start:testdb` called
with no `rhx`, before any keeper made it) is named by the keeper's next invocation, which finds its box empty or a container
outside it, and then at that seat's stop. it is a warn: never refused, never struck. until that invocation, rhachet knows naught
of it.

### a breach after the invocation

the kernel ends the kept process at once when the box passes a limit, and no rhachet process is alive to see it. the next
rhachet process reads the count off the box and writes the strike, on the keeper and on the trigg that found its box empty and filled it. the box outlives
its last process, so the count does too, and the user's own journal has the time of each kill
(`src/domain.operations/mech/keepers/setMechKeeperStrikes.integration.test.ts`).

- each breach is one strike, at its own time, however many processes it ended: those ended less than a minute after its first are of that breach. where the journal kept no times, they are one strike per read, which says how many processes were ended
- past `proc.depth` the kernel ends none: it refuses each new process, and what is up goes on, half dead. the next invocation of any skill in that worktree, or an init, ends the box and strikes the keeper. so whoever calls it next has a fresh one, unstruck (case3 of that same test)
- a container that meets its own `mem_limit` is no breach of the keeper's: docker tells of it
- the keeper isn't at fault for an end by a full `budget.sum`, or by a host out of ram: no strike, one `ended` record, told once
- the invocation that reads it may be another skill's, so its invoker is no one to tell. the next stop of a clone that carries the keeper's role tells it, once, whatever trigg filled the box, a call too
- the third strike shuts the box, then ends all in it, so a process with `restart: always` starts none there. `rhx roles mech
  quarantine del --skill <keeper> --mode apply` opens it (`../domain=roles.mech.budget/define.strike-and-quarantine.md`). so
  does an invocation on a trigg that is not quarantined: strikes are per trigg, for a keeper too
- a keeper no budget reaches is still measured, never struck, and its kept process is not ended
- on a box with no delegated cgroup the keeper runs unwatched, with a warn where it has a budget, and is never refused for it

## .its budget

a keeper has one budget, and no budget apart for its kept process.

| key | limits |
|---|---|
| `time.*` | the invocation alone: it totals the invocation, and ends with it |
| `iron.cpu.rate` · `iron.ram.size` | the invocation and the kept process, together |
| `proc.depth` | the invocation and the kept process, together |
| `proc.width` | invocations of the skill side by side on one trigg, as for any skill; a kept process is no invocation |

- `rhx roles mech cost` prices each key by what it limits: `iron.cpu.rate`, `iron.ram.size`, and `proc.depth` by the box, what is up now counted in, and `time.*` by the invocation. `statistics` has the box on a line of its own, "kept up", and each invocation by itself
- an invocation past `time.wall` is cancelled and struck, as any skill is
- **a keeper takes no `iron.disk` key yet**: one is ignored, and the stop names it. so no budget stops a server that logs without end: have it rotate its own log
- the layers and what each key limits: `../domain=roles.mech.budget/define.mech-yml-layers.md`

## .example

```ts
// the role's build, in its `mech`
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

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
