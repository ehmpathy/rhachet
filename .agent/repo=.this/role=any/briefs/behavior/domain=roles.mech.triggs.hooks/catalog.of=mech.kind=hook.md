# catalog.of=mech.kind=hook

a hook is a trigg on a brain event: when the event fires, it invokes a skill.

**what starts an invocation:** a brain event (`hook://brain.onBoot`, `onTool`, `onStop`, `onTalk`). `rhx init` wires the hook into
each actor's brain dir; the brain-cli fires it through `brain.hooks.dispatch`.
**who waits:** the brain. an `onTool` hook may gate the tool call with its verdict.
**lifetime:** one invocation of its skill per event.

## .the declaration

- `source`: the address of the brain event: `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, or
  `hook://brain.onTalk`. it belongs to no role
- `filter`: required, and may be `null`. `null` says every event is wanted, on purpose; a filter left out is refused where
  authored. name the tools the skill acts on: every other call then starts no invocation, and the brain waits on none. what
  `filter` matches, by event:

  | event | `what` is a regex over | `when` |
  |---|---|---|
  | `hook://brain.onBoot` | which boot: `SessionStart`, `PreCompact`, or `PostCompact` | — |
  | `hook://brain.onTool` | a tool's name | `before` or `after` the call |
  | `hook://brain.onStop` | —, so `filter: null` | — |
  | `hook://brain.onTalk` | —, so `filter: null` | — |

  `SessionStart` is every boot, one after a compaction too, and `PostCompact` is that one alone; a `what` that names no boot is a fault. a `when` left out is `before`.
  two of these wait on a release of `rhachet-brains-anthropic`: till then an `after` hook runs before its call, and a hook on `PreCompact` alone never runs

- `invoke`: one `rhx` call of a skill of the role, as typed in a terminal; never a shell line. plain words, `'…'`, and `"…"` are read as typed, and `--repo` and
  `--role` wherever they stand. a `$`, a pipe, `&&`, or a glob outside quotes makes the trigg a fault, since no shell reads it
- `budget`: optional, for this trigg only
- two hooks alike in `source` and `invoke` are refused where authored: widen the `filter`
- the role's generated `mech.yml` lists every hook, so a consumer reads each trigg the role installs; a mod changes only its
  limits. the older form, `{ command, timeout, filter? }` under `hooks.onBrain.<event>`, still parses
  (`../domain=roles.mech.budget/define.mech-yml-layers.md`)
- **`rhx <skill>` costs a hook no more than `bash <file>`.** the dispatcher runs the skill's own file for both, with no start of rhachet: 62.0 ms and
  62.4 ms, measured. so never write a plain command to save that time. it has every budget key, strikes, and a quarantine too, but by an address, `shell://…`, that
  only a consumer's file can name. a package's build,
  `rhx repo introspect`, refuses one, and prints the move: the file to `skills/`, the call to `rhx <skill>`, a `not` line in `boot.yml`

## .when to choose it

a hook is for work that rides a brain event: a lint after an edit, a check at each stop, a boot. it sits on the brain's
critical path, so its work is short. work that must run on a clock is a cron; work on events from outside is a sock. two
hooks that do the work of a count and a clock are shown in `../domain=roles.mech.triggs/howto.debounce-a-skill.md`.

## .the rules

- a hook's invocation is an invocation of its skill, under the skill's budget, save each key the hook sets for itself
- a **guard** is `hook://brain.onTool` with `when: before`: the one hook that can deny. no new key marks it
- on a cancel, a refusal, or a quarantine, a guard denies by exit 2, with its reason on stderr, and never allows; any other
  hook is skipped, with a line on stderr, and the brain goes on. so a lint hook with no room to run never denies an edit.
  what a hook's own skill answers, exit 2 included, reaches the brain as it is
- a hook with no room, since its skill or its role is full, waits its turn, two seconds at most, and is never struck for it. so a
  burst of tool calls at once never quarantines a sound guard
- a hook that never ends is ended just before the brain would end them all, unstruck, with a budget or with none. so one hung hook
  never costs a peer guard its denial. where what hangs is rhachet's own gate, it is ended the same way, and a guard in it denies
- where a guard's denial is rhachet's, since the guard failed, what cures it still passes, each as a call by itself, and the denial names it. all
  else stays denied:

  | the guard | what still passes |
  |---|---|
  | was cancelled, crashed, found no room, was `lost`, is installed and has a skill that `rhx` doesn't find as it runs, or finds twice, or is quarantined by its strikes | `rhx roles mech quarantine get`, `… del`, or `… snooze`, `rhx roles mech cost`, `rhx init` · a read of any file of that guard's role, published or not · an edit or a write in its `repo=.this` role, in its mod dir, or of `.agent/budget.mech.yml` |
  | is quarantined by hand, with a reason and no strike | `rhx roles mech quarantine get`, `… del`, or `… snooze`, `rhx roles mech cost` |
  | said no | naught: it is obeyed |

- a package's guard is cured by a shadow: a copy of its file, with the fix, in `.agent/repo=.mods/role=<role>/skills/<skill>.sh`, with a
  `boot.yml` in that mod that says `of: <repo>/<role>`. the denial prints both paths; `rhx init` links it
- **trap a crash in your guard, and say so.** exit 2 is how a guard says no, and bash ends a file it can't parse by 2 as well. rhachet
  tells a crash by any other exit, by a line on stderr that opens with `💥 MalfunctionError`, or by bash's own `<file>: line <n>: `. a crash
  still denies, yet its own mend passes. so trap what fails in your guard, print `💥 MalfunctionError: <what>`, and exit 2. with no
  trap, a program that itself ends with 2 under `set -e`, such as `grep` on a file that is gone, reads as a no, and none but a clone without
  that role, or a person, can mend it
- a typo never takes a hook away. where a role's file, a mod of it, or its package can't be read, an init leaves its hooks as they last were, so a guard still denies, one declared in the older place too among them. `rhx init --mechs -hooks` takes none away either: hooks are never left out
- what someone took out does go: an uninstalled package, a role its new version dropped, or a deleted `mech.yml` leaves no hook once a bare `rhx init` has run, and a guard that broke passes that call
- nor does an edit open a guard: one that is installed, and whose `invoke` was edited since with no init, denies on a crash as before
- a hook that is struck says so twice: one line to the person as it is ended, as at a timeout, and then the next stop is refused with it, once; a stop hook's strike refuses that very stop. so no turn ends with it untold. a hook on
  tool calls may be struck three times with no stop between: then that stop tells of the quarantine (`../domain=roles.mech.budget/define.strike-and-quarantine.md`)
- a stop hook may print a `systemMessage` for the person, or refuse by exit 2 or by json. each hook's words, and rhachet's own, reach whom they are for whole: none replaces another
- a repo that declares its actors in `.agent/actors.yml` has the same hooks, verdicts, and notices, each actor by its own roles
- a hook may invoke a keeper, as any skill: an `onBoot` hook on `rhx github.forward` starts its kept process at each boot,
  and the keeper finds what is up. its skill may set an event into a sock
- a hook's form is where it is declared: under `triggs`, or in the older place, `hooks.onBrain`. a hook of the older place that no budget reaches ends as it
  does today, whatever way it ends: a guard there that crashes, or that passes its `timeout`, lets the call through. a budget someone wrote binds it, with
  its strikes and its quarantine, whether it calls `rhx <skill>` or is a plain command (`bash …/inits/x.sh`, `node -e …`): past it, a guard denies
- an `rhx` call inside a wider shell line runs as that hook, under its own skill's budget, and each is struck for its own breach alone. where that call is stopped or refused, a guard denies
  whatever the line ends with; where it ends by itself, the line's own verdict stands. `rhx init` names each, until its role moves it to `triggs`
- a guard under `triggs` denies on any end but exit 0. with 0 it allows, unless its output asks or denies: a guard may print `ask`, `deny`, or `allow` as json, as
  claude has it, and an `rhx` call of one counts the same. that verdict reaches claude whole, with no line of rhachet's around it. of many guards the strongest word
  stands: deny, then ask, then allow. where a cure passes a broken guard, a peer's `ask` or `deny` still counts
- a guard is no keeper. as a guard, a skill that says `keeper` only judges, and what it leaves is ended and strikes: a keeper's words may be lost, and a lost verdict would
  read as an allow. anywhere else it is the keeper it says. let the guard call the keeper instead
- a hook under `triggs` that is declared and not installed is named at each turn's stop, with `rhx init` as the fix
- on a box that can limit no invocation, a guard still runs and its own verdict is kept
- the skill may not leave an orphan, save a keeper's kept process

## .its budget

the skill's, per invocation. a hook's `time.wall` is small, as `'PT0.8S'`, since the brain waits on it. strikes count per skill and
trigg, so one skill on `hook://brain.onBoot` and on `hook://brain.onStop` has a budget for each and strikes for each. a repo may limit an event over
every hook on it, a plain command too, or forbid the event: then no role has a hook there once `rhx init` has run, a guard included. the
layers: `../domain=roles.mech.budget/define.mech-yml-layers.md`.

## .example

```ts
// the role's build, in its `mech`: a lint after an edit, and one skill at two events
triggs: {
  hook: [
    {
      source: 'hook://brain.onTool',
      // required: only the calls of these tools; null for every call
      filter: {
        what: 'Write|Edit',
        when: 'after',
      },
      invoke: 'rhx mechanic.lint --scope edited',
      budget: {
        time: {
          wall: 'PT0.8S',
        },
      },
    },
    {
      source: 'hook://brain.onBoot',
      filter: null,
      invoke: 'rhx route.drive --when hook.onBoot',
    },
    {
      source: 'hook://brain.onStop',
      filter: null,
      invoke: 'rhx route.drive --when hook.onStop',
    },
  ],
},
```

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
