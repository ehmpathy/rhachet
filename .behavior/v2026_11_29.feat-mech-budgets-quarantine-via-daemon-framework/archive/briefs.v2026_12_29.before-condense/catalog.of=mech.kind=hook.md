# catalog.of=mech.kind=hook

a hook is a trigg on a brain event: when the event fires, it invokes a skill.

**what starts a run:** a brain event (`hook://brain.onBoot`, `onTool`, `onStop`, `onTalk`). `rhx init` wires the
hook into each actor's brain dir; the brain-cli fires it through `brain.hooks.dispatch`.
**who waits:** the brain. an `onTool` hook may gate the tool call with its verdict.
**lifetime:** one run of its skill per event.

## .the declaration

in the role's build:

```ts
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
  ],
},
```

the role's generated `mech.yml` lists every hook, so a consumer reads each trigg the role
installs; a consumer's mod changes only its limits.

```yaml
# the role's mech.yml — generated
triggs:
  hook:
    - source: hook://brain.onTool
      filter:
        what: 'Write|Edit'
        when: after
      invoke: rhx mechanic.lint --scope edited
      budget:
        time:
          wall: 'PT0.8S'
```

- `source`: the address of the brain event: `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, or
  `hook://brain.onTalk`. it belongs to no role
- `filter`: required, and may be `null`. `null` says every event is wanted, on purpose; a filter left out is refused
  where authored. name the tools the skill acts on: every other call then starts no run, and the brain waits on none.
  what `filter` matches, by event:

  | event | `what` is a regex over | `when` |
  |---|---|---|
  | `hook://brain.onBoot` | which boot: `SessionStart`, `PreCompact`, or `PostCompact` | — |
  | `hook://brain.onTool` | a tool's name | `before` or `after` the call |
  | `hook://brain.onStop` | —, so `filter: null` | — |
  | `hook://brain.onTalk` | —, so `filter: null` | — |
- `invoke`: one `rhx` call of a skill of the role, as typed in a terminal; never a shell line
- no name: two hooks alike in `source` and `invoke` are refused where authored; widen the `filter`
- the old form, `{ command, timeout, filter? }` under `hooks.onBrain.<event>`, still parses: `timeout` reads as `time.wall`, no filter reads
  as `null`, and `rhx init` names each one to move

## .the rules

- a hook's run is a run of its skill, under the skill's budget, save each key the hook sets for itself.
  it sits on the brain's critical path, so its `time.wall` is small
- a **guard** is `hook://brain.onTool` with `when: before`: the one hook that can deny. no new key marks it
- on a cancel, a refusal, or a quarantine, a guard denies by exit 2, with its reason on stderr, and never allows; any
  other hook is skipped, with a line on stderr, and the brain goes on. so a lint hook with no room to run never denies an
  edit. what a hook's own skill answers, exit 2 included, reaches the brain as it is
- a quarantined guard denies each tool call, yet `rhx roles mech quarantine get` and `del` always pass it, so a clone can
  lift what stops it
- a hook may invoke a keeper, as any skill: an `onBoot` hook on `rhx github.forward` starts its kept process at each
  boot, and the keeper finds what is up. its skill may set an event into a sock
- a published hook of the old form runs a bare command (`bash …/inits/x.sh`, `node -e …`), so it has no `skill://`
  address. it is cancelled at its `timeout` and never quarantined, until its role moves it to an `rhx` call; `rhx init`
  names it
- the skill may not leave an orphan, save a keeper's kept process

## .budget

every key, as a skill.

## .example

```ts
// the role's build — one skill, at two events, with its own params at each
triggs: {
  hook: [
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

two entries of one skill, on `hook://brain.onBoot` and `hook://brain.onStop`: each has its own budget, and strikes
count per skill and trigg.

⇒ parent: `../domain=roles.mech/catalog.of=mech._.md`
