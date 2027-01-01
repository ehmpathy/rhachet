# howto.declare-a-mech

a role author declares a skill's budget, a hook, a cron, a sock, or a keeper; prices it from the ledger; tests it; and
fixes a quarantine. a `repo=.this` role writes `.agent/repo=.this/role=<role>/mech.yml` by hand. a package role writes the
same keys in its build, under `mech`. both samples below use the yaml.

## .1 pick the kind

| the work is | declare |
|---|---|
| a pass at each tick of a clock | a cron |
| a pass for each event of a stream | a sock |
| a pass on a brain event | a hook |
| a process that stays warm between invocations | a keeper |
| none of these | a skill, called by hand |

## .2 give a skill a budget

```yaml
skills:
  git.repo.test:
    budget:
      time:
        wall: 'PT90S'
      iron:
        ram:
          size: 'GiB 2'
```

a key you leave out takes the role's `budget.per.default`, else the repo's. a maximum, the role's or the repo's, always limits it: a key right
under a role's or the repo's own `budget:`, as `budget.time.wall`. it has no limit only where none of these sets it. a mistyped value is ignored alone, and the stop
names it. a published role must have a budget that reaches each skill and trigg: `rhx repo introspect` refuses its release
(the full list: `define.who-a-fault-blocks.md`). the layers in full: `../domain=roles.mech.budget/define.mech-yml-layers.md`.

## .3 declare a trigg

each trigg has `source`, `invoke`, `filter` (hook and sock only; `null` says every event), and an optional `budget`.

```yaml
triggs:
  hook:
    - source: hook://brain.onTool
      filter:
        what: 'Write|Edit'
        when: after
      invoke: rhx mechanic.lint --scope edited
  cron:
    - source: rhx get cron://PT1H --output echo
      invoke: rhx git.repo.bundle
  sock:
    - source: rhx get sock://github.events --output echo
      filter:
        what: review
      invoke: rhx git.pull.on-event --kind review
```

- `invoke` is one `rhx` call of a skill, as you type it, never a wider shell line, so rhachet knows whose budget applies. in a
  hook it costs no more than `bash <file>`, and a package with a plain command as a hook is refused at its build
- `source` is the address of a hook's event, or the command that gets a cron's ticks or a sock's events
- a trigg has no name and no key outside the five: one is refused where authored, never dropped. a trigg is told apart by
  its `source` and `invoke`, so two alike in both are refused: widen the `filter`
- each kind is a list, in the build and in `mech.yml` alike; a skill is keyed by its name

where a want goes, when no sixth key takes it:

| the want is about | it goes in |
|---|---|
| which events, how many per invocation | the `source` command, as a flag |
| which kinds of event | `filter` |
| what the invocation does with them | `invoke`, as a param of the skill |
| what the invocation may use | `budget` |
| when it is too soon to run again, what to skip or join | the skill, under its own lock |
| a name for it | nowhere: its skill's name, and what ran it |

- a hook that is slow stalls the brain: give it a small `budget.time.wall` of its own, as `'PT0.8S'`
- a repo may limit a trigg over every role on it, or forbid it, in its `.agent/budget.mech.yml` (`define.mech-yml-layers.md`, `.a trigg, for the whole repo`)

## .4 declare a keeper

```yaml
skills:
  use.testdb:
    keeper:
      reason: tests in later turns share one postgres
    budget:
      time:
        wall: 'PT2M'
      iron:
        ram:
          size: 'GiB 1'
```

the skill file is plain: `docker compose up -d --wait`, then exit. it finds what is up when it runs again.

## .5 price it from the ledger

1. call the skill a few times as it will be used: `rhx git.repo.test`
2. read its figures: `rhx roles mech cost`; each skill shows its limits beside what its invocations used
3. set each key a little above the figure of the heaviest invocation. a key above the default says why in `budget.reason`, with
   the figure. two read otherwise: a rate, `iron.cpu.rate` or `iron.disk.rate`, is a mean, "at least", so leave it room; and where ram says that much of it was file cache, a higher budget gains naught
4. read again after a week: `rhx roles mech statistics --since P7D --by skill`. it ends with what the watch itself used, beside what
   it ended and refused

## .6 test it

```sh
rhx init                                  # installs each trigg; a broken trigg is skipped and named, exit 0
rhx get hook://brain.onTool               # what runs on it, each last outcome
rhx get cron://PT1H                       # last tick, next tick, what runs
echo '{"exid":"t1","kind":"review","body":{}}' | rhx set sock://github.events --what @stdin
rhx roles mech ledger --since PT1H        # one record per invocation: skill, trigg, invoke, outcome
```

## .7 debug a quarantine

three strikes in one hour, or in three ticks of a cron where that is longer, quarantine a skill on one trigg, in this worktree alone.
each strike before it is told: a call's to its invoker, any other's, and a kill in a keeper's box, at the next stop, once; a stop hook's, at that very stop.

1. `rhx roles mech quarantine get --skill git.repo.test` names the skill, the trigg, and the reason
2. `rhx roles mech cost` shows which key the strikes broke, beside its figure
3. fix the work first. raise the key only with a measured figure in `budget.reason`
4. lift it: `rhx roles mech quarantine del --skill git.repo.test --trigg cron://PT1H --mode apply`
5. a mod may raise a budget in `.agent/repo=.mods/role=<role>/mech.yml`; a skill at its role's maximum goes upstream. for a strike on
   `orphan` more budget is no cure: that mod may say `keeper` of the skill, with a `reason`

a hand quarantine takes a reason:
`rhx roles mech quarantine set --skill git.repo.test --reason 'flaky until #123' --mode apply`. `set` and `del` both plan
with no `--mode apply`.
