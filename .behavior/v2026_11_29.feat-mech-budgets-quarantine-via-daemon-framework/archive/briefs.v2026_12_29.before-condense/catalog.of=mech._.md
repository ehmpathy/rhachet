# catalog.of=mech — the four kinds of mech, and how they interact

> a **mech** is a way into a role's work that rhachet runs and watches. each is a **skill** or a
> **trigg**. a skill is the work. a trigg is what sets one to run: a hook, a cron, or a sock. a skill that leaves
> a process alive on purpose is a **keeper**. every run is measured, and one that a budget reaches is capped, struck,
> and quarantined by it. each is recorded as its skill, on what ran it, never by the process it runs.
>
> ⚠️ not `keyrack.mech` (a credential transform: `PERMANENT_VIA_REPLICA`, `EPHEMERAL_VIA_AWS_SSO`).
> the two share only a word; a bare "mech" in prose means `roles.mech`, and keyrack prose writes
> "keyrack mech".

## .the decomposition

| kind | is | what starts a run | who waits |
|---|---|---|---|
| `skill` | the work | a caller (`rhx <skill>`), or a trigg | the caller |
| `hook` | a trigg on a brain event | the brain-cli, when the event fires | the brain; a hook may gate a tool call |
| `cron` | a trigg on a schedule | the os timer, at each tick | no one |
| `sock` | a trigg on a stream | an event set into the stream, if a filter matches | a sender, until its event is kept |

a **keeper** is a skill with `keeper`: it is called as any skill is, and what it leaves alive is its kept process
(`../domain=roles.mech.skills.keepers/define.keeper.md`). it is no fifth kind, and no trigg.

**a skill belongs to a role. a trigg belongs to none.** `hook://brain.onStop`, `cron://PT1H`, and `sock://github.events` are plain
facts, the same for every role. a role only registers its skills to run on them, one entry each, under `triggs`.

the absent cells are already kinds:
- a caller that will not wait → it sets an event into a sock
- a pulse → a cron; a listener → a sock; a warm process → a keeper
- a trigg with no skill → no such need; the work is always a skill

the domain has two core parts, and each is declared, observed, and enforced: the **triggs** (what runs a skill, and
when) and the **budget** (what a run may use). a skill is what both act on.

## .what wakes a mech

a mech wakes on a **pulse** (a cron) or a **stream** (a sock), and no other way;
`rule.forbid.mech.pollers` forbids the third. the mech framework **consumes**: it never publishes a
stream, and a sock is blind to who does
(`../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` `.consumption, never publication`).

what an event means (wake the seat now, or append to a feed it reads on a pulse) is the
subscriber's role's policy, never rhachet's.

## .declaration — the build is the source, `mech.yml` is its render

| file | who writes it | what it lists |
|---|---|---|
| the role's build | the role's author | every hook, cron, and sock, in one shape; under `skills:`, a skill with a budget, or with `keeper` |
| the role's `mech.yml` | generated from the build; never edited by hand | under `triggs:`, every hook, cron, and sock, in full; under `skills:`, a skill only where it carries a budget or `keeper` (its file already lists it) |
| a `repo=.this` role's `mech.yml` | the repo, by hand, beside its `boot.yml` | the same, in the same shape: such a role has no build, so this file is the source |
| a mod, `.agent/repo=.mods/role=<role>/mech.yml` | the consumer | only what it changes: an entry's `budget`, found by the `source` and `invoke` its role wrote. it may raise a budget |
| the repo's `.agent/budget.mech.yml` | the consumer, opt-in | no mech by name: `budget.sum`, `budget.per.default`, and `budget.per.maximum`, over every role in the repo, those with no `mech.yml` too. `rhx init` never writes it |

**one closed shape for every trigg**, `RoleTrigg`, with five keys: `kind`, `source`, `filter`, `invoke`, `budget`. it
has no name key.

| kind | `source`: what runs it | `filter` | `invoke` | `budget` |
|---|---|---|---|---|
| hook | the address of a brain event: `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, `hook://brain.onTalk` | required, may be `null`: a regex over what the event names, as a tool | ✓ | optional |
| cron | the command that gets its ticks: `rhx get cron://PT1H --output echo` | — | ✓ | optional |
| sock | the command that gets its events: `rhx get sock://github.events --output echo [--limit <n>]` | required, may be `null`: a regex over the event's `kind` | ✓ | optional |

every trigg's `source` is an address or the command that gets its events.

no other key exists, on any kind: one is refused where authored, never dropped. before you ask for one, see where the
want goes:

| the want is about | it goes in |
|---|---|
| which events, how many per run | the `source` command, as a flag |
| which kinds of event | `filter` |
| what the run does with them | `invoke`, as a param of the skill |
| what the run may use | `budget` |
| when it is too soon to run again, what to skip or join | the skill, under its own lock |
| a name for it | nowhere: its skill's name, and what ran it |

```ts
// the role's build — the source
triggs: {
  hook: [
    {
      source: 'hook://brain.onStop',
      filter: null,
      invoke: 'rhx digest.tick --kind turn',
    },
  ],
  cron: [
    {
      source: 'rhx get cron://PT1M --output echo',
      invoke: 'rhx digest.tick --kind clock',
      budget: {
        time: {
          wall: 'PT2M',
        },
      },
    },
  ],
  sock: [
    {
      source: 'rhx get sock://github.events --output echo',
      filter: {
        what: 'review',
      },
      invoke: 'rhx git.pull.on-event --kind review',
    },
  ],
},
skills: {
  'github.forward': {
    keeper: {
      reason: 'github sends events only down a live connection',
    },
    budget: {
      iron: {
        ram: {
          size: 'MiB 256',
        },
      },
    },
  },
},
```

```yaml
# .agent/repo=<repo>/role=<role>/mech.yml — generated; what a consumer reads
triggs:
  hook:
    - source: hook://brain.onStop
      filter: null
      invoke: rhx digest.tick --kind turn
  cron:
    - source: rhx get cron://PT1M --output echo
      invoke: rhx digest.tick --kind clock
      budget:
        time:
          wall: 'PT2M'
  sock:
    - source: rhx get sock://github.events --output echo
      filter:
        what: review
      invoke: rhx git.pull.on-event --kind review
skills:
  github.forward:
    keeper:
      reason: github sends events only down a live connection
    budget:
      iron:
        ram:
          size: 'MiB 256'
```

```yaml
# .agent/repo=.mods/…/mech.yml — a consumer's mod: sparse. source and invoke find the entry; budget changes it
triggs:
  cron:
    - source: rhx get cron://PT1M --output echo
      invoke: rhx digest.tick --kind clock
      budget:
        time:
          wall: 'PT1M'
```

- a role's mechs are observable: every trigg a role installs is a line a consumer can read, hooks
  included. none is magic
- `invoke` is one `rhx` call of a skill, as typed in a terminal, never a wider shell line, so rhachet knows whose budget applies
- each kind is a list, in the build and in `mech.yml` alike; its `kind` is the list it sits in. a skill is keyed by its
  name, since its file already makes it unique
- an entry is told apart by its `source` and `invoke`. two alike in both are one entry with a wider `filter`, so the
  second is refused where authored
- per key, the first layer that sets it wins: the trigg's entry, its skill's own budget, the role's
  `budget.per.default`, the repo's. the lower of the two `budget.per.maximum` always caps it: a value above is lowered to
  it, and where no layer sets the key, the maximum is the value. with no layer and no maximum, the key has no limit
- `proc.width` is the skill's, over every trigg and caller: no entry sets it. an entry's `budget` narrows its own run
  only
- a budget with a key above the default says why in its own `reason`, inside the budget, with the measured figure
- a package's role with no `boot.yml`, no `budget.tokens`, a skill or a trigg that no budget of its role reaches, or any
  fault below cannot be released: `rhx repo introspect` refuses it (the one list: requirement 37)
- the older hook form, `hooks.onBrain.<event>` with `{ command, timeout, filter? }`, is still read
- a run that calls an os scheduler (`crontab`, `at`, `batch`, `systemd-run`, `systemctl --user enable|start`) is
  refused, and the refusal names a cron as the fix. no key allows it, and `allow.scheduler` is gone
- a brief on the layers in full, `define.mech-yml-layers`, is owed (`inventory.of=brief._.md`). `rhx roles mech cost` prints each mech's effective limits and the layer that set each

## .a broken entry never blocks an enrollment

`rhx init`, `rhx enroll`, and a brain's boot always go through (`../../rule.forbid.blocks-on-enrollment.md`). what is
broken is skipped and named with its fix, and all the rest installs:

| broken | what applies instead |
|---|---|
| one trigg: an unknown key, no `filter`, a repeat of another | that trigg isn't installed; the role's others are |
| one budget value: mistyped, no unit, or where it may not sit | that value alone is ignored, and the next layer's binds; the maximum still caps; its skill runs, and its trigg installs |
| a budget value above the maximum, a mod's too | it is lowered to the maximum |
| a role's `mech.yml` that won't parse | none of its triggs; its skills run under the repo's file, where one exists |
| the repo's `.agent/budget.mech.yml` that won't parse | no repo file: the roles' own budgets apply alone |
| a mod that names no entry | the mod isn't applied; the role runs as published |
| a box with no timer or socket units | crons and tree socks aren't installed; hooks and skills are |
| a box with no delegated cgroup | runs go on unwatched: the record says `unwatched`, one stderr line names the fix, and the stop names it once per turn; a quarantine marker still refuses |
| a cap this box cannot keep (a disk key on an old kernel) | the skill runs, its other caps bind, its record names the key, and the stop names it once per turn |

the stop refuses the first stop of each turn until each fault this repo can fix is fixed. a fault in a compiled role is
its author's, whose build refuses it before a release; here it is only a notice.

## .identity

**a mech's address is its skill's**, since only skills have names:

```
skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle
```

a quarantine is picked by skill, trigg, and clone, in any combination; one left out means all of them. it reaches one worktree, unless `--scope grove` (F111, F120):

| selector | takes |
|---|---|
| `--skill` | the address, or the skill's bare name where only one role has it |
| `--trigg` | what ran it: `hook://brain.onStop` · `cron://PT1H` · `sock://github.events` · `call`, for a direct call |
| `--scope` | `tree`, the worktree you are in, by default; or `grove`, every worktree on the box |
| `--clone` | `@:<clone>` |

- a report says both: `skill://…/skill=git.repo.bundle, on cron://PT1H`; a direct call says `call`
- **three strikes quarantine one skill on one trigg, in the worktree they happened in**, for every clone there, within one
  window: one hour, or three ticks of the cron where that is longer. no key sets it, and no key widens it: each worktree has
  its own branch, so its own version of the skill. `git.repo.bundle` quarantined on `cron://PT1H` still runs when called by
  hand. `quarantine del --skill …` lifts every quarantine it has in this worktree. a `del` inside a wider quarantine lifts
  naught, exits 2, and names the wider one
- **a quarantine may be set by hand**, with a `--reason '<why>'`: a skill whatever runs it, every skill on one trigg, or the
  two together, for every clone or one. it reaches this worktree too, and no other. `--scope grove`, by hand, is the only
  way to every worktree on the box. `set` needs `--skill` or `--trigg`. `set` and `del` both plan by default, and act only
  with `--mode apply`
- the marker is a file at
  `~/.rhachet/quarantine/repo=ehmpathy/role=prioritizer/skill=eco.burn/trigg=call/tree=<dir>/clone=all.json`.
  what a selector leaves out is written `all`, and `clone=all` covers every copy of a sock. the trigg's uri and the tree's dir
  are percent-encoded in the path. a clone's exit runs a recorded `del` of what it set, and `rhx init` drops the markers of a
  worktree that is gone
- a **budget** belongs to the entry. so two entries of one skill on one stream (`--kind review`, `--kind check`) have a
  budget each, and may run at once, yet share their strikes, since both run one skill on one trigg. a run's record
  names its `invoke`, so an entry's cost is read beside its own budget
- a **keeper** has one box per worktree, however its params differ: `dev.server --app web` and `dev.server --app admin`
  share it

## .what is measured

**a run is what is measured, struck, and quarantined**: never the trigg, and never a process the
run talks to.

- every run is measured: each writes its ledger record, with its skill, its trigg, its clone, and its `invoke`. a run
  that a budget reaches is capped by it. a run no budget reaches is never struck, cancelled, or auto-quarantined
- the run's budget covers its own node — cpu, ram, tasks, wall — its waits included
- a run that talks to a kept process pays for its own wait; the keeper's budget covers the process
- the two stack: neither hides cost from the other
- a refusal leads with `rhx roles mech cost`, to read the figures. a mod that grants budget comes last, and only with a
  measured figure in its `reason`. for a skill already at its role's maximum, the refusal names the upstream path alone

a run's record names:

```json
{
  "skill": "skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle",
  "trigg": "cron://PT1H",
  "invoke": "rhx git.repo.bundle",
  "tree": "/home/camper/git/ehmpathy/rhachet",
  "clone": null
}
```

`tree` is the worktree it ran in. `clone` is null where a human called, or no clone was near.

## .who runs each kind — no daemon

| kind | woken by | installed by |
|---|---|---|
| `skill` | `rhx` | its file, linked by `rhx init` |
| `hook` | the brain-cli, through `brain.hooks.dispatch` | `rhx init` |
| `cron` | an os timer (systemd `--user`); each tick is one short `rhx` run | `rhx init` |
| `sock` | the tree's copy: os socket activation; a clone's copy: the clone's own process | `rhx init` |

no rhachet process lives just to wait for a trigg: the os waits. a keeper's kept process is the role's own work, in its
keeper's box. every fact a run needs from the last (strikes, the rate window, the ledger, one run at a time) lives on disk
under a lock (F47).

## .how they interact

| from | to | the act | whose budget pays |
|---|---|---|---|
| hook · cron · sock | skill | invoke it | the skill, per run; a trigg override where declared |
| a keeper's kept process | skill | invoke it (`rhx <skill>`), whenever it decides | the skill, per run, with a budget of its own and strikes of its own |
| any caller | keeper | call it, as any skill | the keeper's one budget: the run, and the kept process |
| any skill run · a kept process · a peer clone · any process on the box | sock | set an event (`rhx set sock://<source>`) | each skill registered on it, per event |
| any skill run | a kept process | talk to it (a socket, a file, a port) | each caller for its own wait; the keeper for its process |
| any run | an os scheduler | refused at the call, with a cron as the fix; only `rhx init` writes units | — |
| any mech | any other mech | a breach or a quarantine of one never touches another | — |

## .the verbs

the cli nests as the domain does (`define.the-cli-nests-as-the-domain-does.md`, beside this catalog):

```
rhx roles
├─ cost                        # what each role costs: its boot, and its mechs
├─ skills  get                 # the work; `rhx list` is short for it
│  └─ keepers  get | del       # each keeper's reason, and its use against its caps; `del` ends its kept process
├─ triggs  get                 # every trigg of this worktree
│  ├─ hooks  get
│  ├─ crons  get               # next tick, last run
│  └─ socks  get               # their skills and copies
│     └─ event  get | set      # short: rhx get|set sock://<source>
└─ mech
   ├─ cost                     # each budget beside its measured use
   ├─ statistics | ledger      # --since PT24H, --by skill|trigg|clone|role
   └─ quarantine  get | set | del
```

- `rhx get <address>` answers for one address of any kind: what runs on it, each one's last outcome, its quarantines.
  `rhx get cron://<duration>` adds its last and next tick
- `quarantine get` and `del` always pass a quarantined guard

a skill, a keeper too, runs as `rhx <skill>`; installs stay with `rhx init`, which installs every hook, cron, and sock by
default (`--mechs hooks,crons,socks`; `--mechs -crons` drops one, F59). the flag keeps its name, since a later release
may let it leave out skills too. an `rhx get` of a hook, a cron, or a sock is a lookup, glyph `🔭`; an init is `🔧`; mech
verbs, hooks, and quarantines are `🪝`. rhachet's own output has no mascot: `🐚` and `🐢` stay in the mechanic's own skills.

## .the members

one subdomain per kind, a peer dir of this one:

- `../domain=roles.mech.skills/catalog.of=mech.kind=skill.md`
- `../domain=roles.mech.triggs.hooks/catalog.of=mech.kind=hook.md`
- `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md`
- `../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` · how to feed one:
  `../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`
- `../domain=roles.mech.skills.keepers/define.keeper.md` — a skill that leaves a process alive

## .see also

- `philosophy.a-budget-ratchets-practice` — why mechs carry budgets at all
- in `../domain=roles.mech.triggs/`, for every trigg:
  - `philosophy.rhachet-waits-so-role-code-does-not.md` — why a role never builds its own wait
  - `rule.forbid.mech.daemons.md` — the cue for an author
  - `rule.forbid.mech.pollers.md` — a mech waits on a time (cron) or a stream (sock); never a poll where a
    stream says it
  - `howto.debounce-a-skill.md` — a hook and a cron invoke one skill under a lock
- `../../rule.require.literal-commands-in-declarations.md` — why an `invoke`, and the `source` of a cron or a sock, are commands
- `../../rule.forbid.blocks-on-enrollment.md` — why a broken entry is skipped, never refused at `rhx init`
- `../../define.clone.lifecycle.streams.md` — the lifecycle streams rhachet publishes: cursor (exchange) and breach (liveness, idleness, quarantine)
- `../../domain.terms/term=mech.skill._.choice._.md` · `term=mech.skill.keeper._.choice._.md` ·
  `term=mech.trigg._.choice._.md` ·
  `term=mech.router._.choice._.md` · `term=mech.trigg.cron._.choice._.md` · `term=mech.trigg.sock._.choice._.md` —
  the terms
- `inventory.of=brief._.md`, beside this catalog — every brief a newcomer reads, in order
