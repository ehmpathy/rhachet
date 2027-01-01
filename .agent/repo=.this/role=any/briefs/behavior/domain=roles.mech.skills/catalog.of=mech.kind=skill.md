# catalog.of=mech.kind=skill

a skill is the work. every trigg (a hook, a cron, or a sock) invokes a skill. a skill that leaves a process alive on
purpose is a keeper (`../domain=roles.mech.skills.keepers/define.keeper.md`).

**what starts an invocation:** an invoker, `rhx <skill>`: a human, a clone, or a trigg that invokes it.
**who waits:** the invoker, for the skill's output and exit code. a cron or a sock waits for no one.
**lifetime:** one invocation. at exit its node must be empty, else each leftover is ended as an orphan, and the invocation struck.

## .the declaration

- its file, `skills/<name>.sh`, declares it; no other list does. the role's build names a skill only to give it a budget,
  or to mark it a keeper, and the role's generated `mech.yml` lists it only then
- its address is `skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle`; on the cli its bare name works where one role
  has it
- a skill belongs to a role, and is keyed by its name

## .when to choose it

the work is a skill always. whether it runs by hand, on a clock, on a stream, or on a brain event is its trigg's choice,
and not the skill's. a skill that must stay warm between invocations is a keeper.

## .the rules

- an invocation invoked by a trigg is an invocation of the skill, under the skill's budget, save each key the trigg sets for itself.
  `proc.width` is the skill's alone, and counts on each trigg by itself: direct calls never keep a hook, a tick, or an event from its invocation.
  so a width of 1 is no lock: a skill that can't bear two invocations at once takes a lock of its own
- a skill may talk to a live process of a keeper, or set an event into any sock's source. an invocation that talks to a kept process
  pays for its own wait; the keeper's budget covers the process, and the two stack
- a skill that calls another through `rhx` starts it in a node of its own below the invoker's: a cancel of the invoker ends
  both, and a refused invokee is no strike on its invoker. it counts in its own skill's `proc.width`, and in a `budget.sum` as part of its invoker
- a skill may not call an os scheduler (`crontab`, `at`, `batch`, `systemd-run`, `systemctl --user enable|start`): the call
  is refused, and the refusal names a cron as the fix. no key allows it, and no scan of schedules runs at boot, at stop, or
  after an invocation
- a skill never sets or dels a cron or a sock: they install with the role (`rhx init`)
- a process left alive at its exit, in a skill that is no keeper: ended, struck on `orphan`. it is found from process facts,
  never from a read of the skill's text. one that moves itself out of its node is evasion, out of scope.
  a clone that the skill enrolls with `--async` is no leftover: rhachet takes it out of the invocation, and it lives on.
  a skill with `iron.disk.size` can't enroll one: it may write in its own dir alone, and a clone needs more. so `rhx enroll` exits 2 at once there;
  enroll it before, or from a skill with no disk key
- every invocation is measured: each writes its ledger record, with its skill, its trigg, its clone, and its `invoke`

## .its budget

an invocation has a limit only where a budget was written, in the role's `mech.yml` or the repo's `.agent/budget.mech.yml`; the
layers, the maximum, and what each key limits are in `../domain=roles.mech.budget/define.mech-yml-layers.md`. a skill no
budget reaches is still measured, and never struck, cancelled, or auto-quarantined. a published role is refused at its build
unless a budget of its role reaches each skill (`../domain=roles.mech/define.who-a-fault-blocks.md`).

past a rate, an invocation is **spread**: slowed to it, and it finishes. past any other key it is **struck**: cancelled, or refused
at its start, and three strikes quarantine it (`../domain=roles.mech.budget/define.strike-and-quarantine.md`).

## .example

```ts
// the role's build, in its `mech`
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

a consumer that runs a larger repo loosens it in a mod, which may change the budget, or say the skill is a keeper
(`../domain=roles.mech.budget/define.mech-yml-layers.md`).

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
