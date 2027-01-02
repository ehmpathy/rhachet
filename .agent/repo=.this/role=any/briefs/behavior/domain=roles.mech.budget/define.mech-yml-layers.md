# define.mech-yml-layers

> **a limit exists only where someone wrote one. per key, the first layer that sets it wins; of the maximums, the
> lowest one binds.** rhachet ships no default, and `rhx init` never writes a budget.

## .the files

| file | who writes it | what it lists |
|---|---|---|
| the role's build, in its `mech` | the role's author, in a package | every hook, cron, and sock in one shape; under `skills:`, a skill with a budget or a `keeper` |
| the role's `mech.yml` | generated from the build, never by hand | under `triggs:`, every hook, cron, and sock, in full; under `skills:`, a skill only where it carries a budget or a `keeper` |
| a `repo=.this` role's `mech.yml` | the repo, by hand, beside its `boot.yml` | the same shape. such a role has no build, so this file is the source |
| a mod, `.agent/repo=.mods/role=<role>/mech.yml` | the consumer | only what it changes: the role's, a skill's, or a trigg's `budget`, and a skill's `keeper`. sparse |
| the repo's `.agent/budget.mech.yml` | the consumer, opt-in | no mech by name. under `budget:`, a sum, a default, and a maximum over each role in the repo, those with no `mech.yml` too. under `triggs:`, a trigg by its address, to limit it or forbid it |

- a skill's file (`skills/<name>.sh`) declares the skill; no list does. the build names it only to give it a budget or a
  `keeper`
- what a mod may say, and no more:

  | of | it may | it may not |
  |---|---|---|
  | a skill | set or raise its `budget`; say `keeper: { reason }` | take a `keeper` away |
  | a trigg, found by the `source` and `invoke` its role wrote | set or raise its `budget` | add one, remove one, or change its `source`, `filter`, or `invoke`. a `filter` there is ignored, and named |
  | the role itself | set or raise its `budget`: a sum, a default, a maximum, key by key | — |
  | a quarantine | — | lift it |

  `keeper` is there for a package's skill that leaves a process on purpose and doesn't say so yet
  (`../domain=roles.mech.skills.keepers/define.keeper.md`)
- a mod that names no trigg is not applied. `rhx init` goes on, and the stop names it
- the repo's file is never written by `rhx init`. from the day you write it, a budget reaches every skill, so what one leaves alive is ended,
  and the skill struck. run `rhx roles mech cost` first: it calls out each skill that left a process, and prints the mod that makes it a
  keeper. so does the first strike of one, with two left
- a role's file, or a mod of it, that can't be read takes no limit away: what it last had here binds till it is fixed. one never read here is under the repo's file alone. the repo's
  file is under the same rule: a slip in it leaves each of its limits as last read, so it never lifts every limit at once
- a limit you write binds at the next start, on what is alive already too: a sum ends the invocations past it, unstruck, and a
  `proc.width` counts them all, so none starts till enough have ended
- the generated file's order and layout are no promise; its content is
- a hook of the older form, `{ command, timeout, filter? }`, still parses: `timeout` ends it, as it does today, and is no budget, so it
  strikes no one. no `filter` reads as `null`. each budget key and each layer reaches it as any hook
- **a hook that is a plain command**, as `bash <file>`, has an address in place of a skill's name: `shell://repo=<repo>/role=<role>/file=<path>`, or
  `…/call=<hash>` where it runs no one file of its role. `rhx roles mech cost` prints it. under `skills:` of a mod, or of a `repo=.this` role, that address is a key, for a
  `budget` or a `keeper`

## .the three headers

| header | is | applies to |
|---|---|---|
| `budget.sum` | the most all live invocations of a role may use together | a key that sums only |
| `budget.per.default` | what an invocation gets for a key it sets none of | every key but `iron.disk` |
| `budget.per.maximum`, or no header at all | the most one invocation may have | every key |

**a key with no header in front is the maximum**: `budget.time.wall` reads as `budget.per.maximum.time.wall`. a skill's budget and a trigg's
have no headers, and a key there is the most one invocation of it may have, too. the long form is still read; one key said both ways takes the lower, and the stop names it.

a part never outgrows its whole: a default and a named trigg fit the maximum, which fits the sum. a breach of the sum ends
the invocation unstruck.

## .which value wins

per key, the first layer that sets it:

1. the trigg's own `budget`
2. its skill's own `budget`
3. the role's `budget.per.default`
4. the repo's `budget.per.default`

- a maximum always limits: the lowest of the role's, the repo's, and the repo's for the trigg the invocation is on. a value above it is lowered to it. where
  no layer sets a key, the maximum is the value
- **an `iron.disk` key is the exception.** it also keeps the skill's writes in its own dir, so only a skill's or a trigg's own budget gives one,
  a mod's too. a maximum, or a trigg's limit, lowers it and gives none; under `per.default` it is ignored, and named. a disk maximum or sum that no
  skill has a key for reaches no one, and the stop says so
- with no layer and no maximum, the key has no limit. an invocation no budget reaches is measured, and never struck, cancelled, or
  auto-quarantined
- a budget value that is mistyped, has no unit, or sits where it may not is ignored alone. the next layer's binds, and the
  stop names it with its fix
- a key above the default says why in `reason`, inside the budget, with the measured figure
- `proc.width` is the skill's: no trigg sets it. each trigg counts by itself, whoever the invoker: calls, each hook event, each cron, each sock. a
  `sum` counts them all together, and a skill that an invocation calls as part of that invocation: in the sum of the role that invoked it, and never as one more
- `rhx roles mech cost` prints each mech's effective limits, and the layer that set each

## .a trigg, for the whole repo

the repo's file may limit a trigg, or forbid it, whichever role or skill is on it. each has an address as its `source`, and one of the two:

```yaml
# .agent/budget.mech.yml
triggs:
  hook:
    - source: hook://brain.onTool
      budget:
        time:
          wall: 'PT2S'
        reason: the brain waits on it
    - source: hook://brain.onTalk
      forbid:
        reason: the lifecycle events do this
```

- the address alone: `hook://brain.onTalk`, `cron://PT1H`, `sock://github.events`. no flags, no `filter`, no `invoke`
- **a `budget` is one more maximum**, from the next invocation on. it takes the keys a trigg may set, so no `proc.width`, `sum`, or `per.default`. a breach
  strikes the skill on that trigg, as any does. it reaches each invocation there: an `rhx` skill's, and a hook that is a plain command alike
- a skill on a limited trigg is under a budget, so what it leaves alive there is ended too; called by hand, it isn't for that
- a keeper there is bound by the limit's `time.*` alone. its box is one for every trigg, so the skill's own budget sizes it, and `rhx roles mech cost` says so. a guard never runs
  in a box, so each key of the limit binds it, a keeper or not
- **a `forbid` reads as if no role had a trigg there.** the next `rhx init` takes each one away and says how many, each guard by name, one declared under
  `hooks.onBrain` too. each stop asks for that init till it has run. what a sock owed reads `failed`, and is told
- a `forbid` with no `reason`, both words at once, neither, or an address said twice: that trigg is skipped, and the stop names it

## .what each key limits

every value carries its unit, so a reader never asks "256 of what?".

| key | unit | limits | past it |
|---|---|---|---|
| `time.wall` | `IsoDuration`, `'PT90S'` | wall time of one invocation | cancelled, struck |
| `time.cpu` | `IsoDuration`, cpu time | cpu time of one invocation; two cores busy for 15s is 30s | cancelled, struck |
| `iron.cpu.rate` | `CORE`, `'CORE 2'` | cores kept busy at once | slowed to it, never struck |
| `iron.ram.size` | a size, `'MiB 256'` | memory at once | cancelled, struck |
| `iron.disk.size` | a size, `'GiB 5'` | the bytes in the mech's own dir, across invocations; confines its writes there | the write is refused, struck |
| `iron.disk.rate` | a size per time, `'MiB/s 50'` | writes only, never reads | writes slowed, never struck |
| `proc.width` | `TASK`, `'TASK 2'` | invocations side by side on one trigg, counted by root task | a call: refused at start, struck. a hook waits its turn, 2 s at most; a tick is refused, and isn't run later; an event stays `kept` and is asked again as an invocation there ends. none of those is struck |
| `proc.depth` | `TASK`, `'TASK 64'` | tasks under one root, a detached one too | cancelled, struck |

- `iron.cpu.size` and `iron.ram.rate` are empty: no kernel control exists for either
- a key takes one family of unit only; any size unit of its family converts. sizes are iec (`MiB` is 1024²)
- either `iron.disk` key keeps the skill's writes in its own dir, so a skill that edits the repo, enrolls a clone, or calls a keeper takes neither. nor does a keeper itself, yet: the key is ignored there, and named. a `budget.sum` for the disk is the total of the skills that have one:
  a skill with none is in no disk sum. `rhx roles mech cost` says which are
- what a skill prints never counts toward its disk keys, into a file or not. so `'B 0'` fits a hook that only prints
- `iron.cpu.rate`, `iron.ram.size`, and `proc.depth` reach the invocation and what a keeper leaves alive; `time.*` totals the invocation alone
- `time.*` and `proc.depth` never sit under `budget.sum`: a total has no sum at one moment, and a depth is per root
- `iron.cpu.rate` times `time.wall` bounds `time.cpu`: `'CORE 2'` over `'PT90S'` is at most 180s, so a `time.cpu` above it
  never breaches first. `rhx init` names one that a skill of this repo has
- `time.wall` counts the time an invocation is awake: ctrl-z stops its clock, till `fg`
- a limit this box cannot keep (a disk key on an old kernel, or a sum that systemd did not set within 5 s) is named by the record, and once by the next stop or boot; the skill
  runs, and its other limits bind

## .a sample

the repo's file, the one a consumer writes by hand:

```yaml
budget:
  sum:
    iron:
      ram:
        size: 'GiB 8'
  per:
    default:
      time:
        wall: 'PT90S'
  # with no header: the most any one invocation may have
  time:
    wall: 'PT20M'
  iron:
    ram:
      size: 'GiB 2'
```

the budget a role's author writes is shown beside each kind, and its full `mech.yml` in
`../domain=roles.mech/howto.declare-a-mech.md`.

⇒ see also: `define.strike-and-quarantine.md` · `../domain=roles.mech/define.who-a-fault-blocks.md`
