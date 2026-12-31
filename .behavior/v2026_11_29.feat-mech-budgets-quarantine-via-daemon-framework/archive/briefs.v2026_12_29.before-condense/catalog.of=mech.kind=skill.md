# catalog.of=mech.kind=skill

a skill is the work. every trigg (a hook, a cron, or a sock) invokes a skill. a skill that leaves a process alive on
purpose is a keeper (`../domain=roles.mech.skills.keepers/define.keeper.md`).

**what starts a run:** a caller, `rhx <skill>`: a human, a clone, or a trigg that invokes it.
**who waits:** the caller, for the skill's output and exit code. a cron or a sock waits for no one.
**lifetime:** one run; at exit its node must be empty, else each leftover is ended, and the run struck. a keeper
is the one skill whose leftover is on purpose.

**its address:** `skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle`. on the cli its bare name works where one
role has it.

## .the declaration

its file, `skills/<name>.sh`, declares it; no other list does. the role's build names a skill only
to give it a budget, or to mark it a keeper, and the role's generated `mech.yml` lists it only then.

```ts
// the role's build
skills: {
  'git.repo.test': {
    budget: {
      time: {
        wall: 'PT90S',
        cpu: 'PT40S',
      },
      iron: {
        ram: {
          size: 'GiB 2',
        },
      },
    },
  },
},
```

```yaml
# the role's mech.yml — generated
skills:
  git.repo.test:
    budget:
      time:
        wall: 'PT90S'
        cpu: 'PT40S'
      iron:
        ram:
          size: 'GiB 2'
```

## .the rules

- a run invoked by a trigg is a run of the skill, under the skill's budget, save each key the trigg
  sets for itself. `proc.width` is the skill's alone, over every trigg and caller: no entry sets it
- a skill may talk to a live process of a keeper, or set an event into any sock's source
- a skill that calls another through `rhx` starts it in a node of its own below the caller's: a cancel of the caller
  ends both, and a refused callee is no strike on its caller
- a skill may not call an os scheduler (`crontab`, `at`, `batch`, `systemd-run`, `systemctl --user enable|start`): the call
  is refused, and the refusal names a cron as the fix. no key allows it
- a skill never sets or dels a cron or a sock: they install with the role (`rhx init`)
- a process left alive at its exit, in a skill that is no keeper: ended, struck on `orphan`

## .a skill's budget

a run has a limit only where a budget was written: in its role's `mech.yml`, or the repo's `.agent/budget.mech.yml`.
rhachet ships no default. a `budget.per.maximum` in either file always caps, where the skill sets no value too. a skill no
budget reaches is still measured: each run writes its ledger record, and it is never struck, cancelled, or
auto-quarantined. a published role is refused at its build unless a budget of its role reaches each skill.

every key, in three groups:

- `time.{wall, cpu}`: totals over a run, as `IsoDuration` (`'PT90S'`)
- `iron.{cpu, ram, disk}.{size, rate}`: the hardware a run may use, as `IsoQuant` words
  (`'CORE 2'`, `'GiB 2'`, `'MiB/s 50'`); `cpu.size` and `ram.rate` are empty. `disk.size`
  confines the run's writes to its mech's dir and refuses the write that does not fit; `disk.rate`
  caps writes, never reads
- `proc.{width, depth}`: the shape of its process trees, in tasks (processes and threads). `width` is
  how many runs stand side by side, counted by their root task (`'TASK 2'`); `depth` is how many
  tasks live under each root (`'TASK 64'`), a detached one included

past a rate, a run is **spread**: slowed to it, and it finishes. past any other key it is **struck**:
cancelled, or refused at its start (`term=mech.budget.spread`, `term=mech.budget.strike`).

## .example

```ts
// the role's build
skills: {
  'git.repo.test': {
    budget: {
      time: {
        wall: 'PT90S',
        cpu: 'PT40S',
      },
      iron: {
        ram: {
          size: 'GiB 2',
        },
      },
      // why its keys sit above the default
      reason: 'tsc needs the heap; week max cpu 31.2s, wall 71.9s',
    },
  },
},
```

a consumer that runs a larger repo loosens it in its own mod:

```yaml
# .agent/repo=.mods/…/mech.yml
skills:
  git.repo.test:
    budget:
      time:
        wall: 'PT3M'
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
