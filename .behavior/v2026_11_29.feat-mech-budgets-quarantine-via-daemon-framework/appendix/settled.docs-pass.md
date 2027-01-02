# settled: what every doc of this design must now say

the one list a docs pass works from. each line is ruled, 2026-12-29. where a doc says otherwise, the doc is wrong.

the shape itself: `../1.vision.domain.object=RoleTrigg.md`. the rules behind it: `[i002]`,
`rule.forbid.blocks-on-enrollment.md`, requirements 37 and 39–42, and the root catalog
`.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`.

## .1 a trigg has five keys, and no name

- `kind`, `source`, `filter`, `invoke`, `budget`. never `slug`; "six keys" is now "five keys"
- a trigg belongs to no role. `cron://PT1H` and `sock://github.events` are the same for every role. only a skill has an
  owner
- an entry is told apart by its `source` and `invoke`. two alike in both are refused where authored: widen the `filter`
- a mod finds an entry by the `source` and `invoke` its role wrote, and may change only its `budget`

## .2 every skill and every trigg has one address, a uri whose scheme is its kind

| kind | its address |
|---|---|
| skill | `skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle` |
| hook | `hook://brain.onBoot`, `hook://brain.onTool`, `hook://brain.onStop`, `hook://brain.onTalk` |
| cron | `cron://PT1H` |
| sock | `sock://github.events` |

- gone: `mech://…`, `sock://repo=…/role=…`, and every dotted name, as `ehmpathy.mechanic.cron.git.repo.bundle`
- a skill's bare name works on the cli where one role has it
- `rhx get <address>` answers for every kind. for a cron and a sock it gets their ticks or events (`--output echo`); for
  every kind, bare, it shows what runs on it, each one's last outcome, and its quarantines:

  ```
  🔭 get hook://brain.onStop
     └─ runs
        ├─ skill://repo=bhrain/role=driver/skill=route.drive · ran · 0.4s wall
        └─ skill://repo=ehmpathy/role=mechanic/skill=git.release · quarantined 2h
  ```

## .3 a quarantine is picked by skill, trigg, and clone

- `rhx roles mech quarantine get|set|del [--skill <s>] [--trigg <t>] [--clone @:<c>]`, in any mix; one left out means all.
  `--mech <mech>` is gone. `--trigg` takes an address, or `call` for a direct call
- `set` needs `--skill` or `--trigg`, and takes `--reason '<why>'` (never `--why`). any actor may `set` or `del`
- three strikes quarantine one skill on one trigg, for all clones. a strike in a clone's own copy of a sock counts for
  that clone alone
- `del --skill x` lifts all of x. a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one
- the marker is a file: `.21` has its path
- budget, retries, and "one run at a time" belong to an entry. strikes and quarantine belong to skill + trigg

## .4 a stream is shared

- one socket per stream, per tree, for clones too: `.agent/.socks/<source>.sock` (`.27`)
- its ledger sits beside it, `<source>.ledger/`. each event is there once, with a status per entry
- any role's entries may read one stream. there is no "ambiguous source", no per-role socket, no "two socks on one
  source": say "two entries on one sock"
- a stream has a specific name: `github.events`, never `events`
- a flood above the event rate is refused and recorded. it strikes no one
- all matched skills quarantined → the event is refused. some → it's kept for the rest, and the skipped ones are named

## .5 no fault ever blocks an enrollment

- `rhx init`, `rhx enroll`, and a brain's boot never fail or stop over a role's fault. exit 0, whatever is broken
- the broken entry is skipped whole and named with its fix; all else installs; the stop refuses the first stop of each
  turn until it's fixed
- so gone: "refused at `rhx init`", "exit 2 at init", "the boot fails". where a role's author meets the refusal instead:
  - a package's role: its build fails (`rhx repo introspect`), so it is never released
  - a `repo=.this` role: the init skips that entry, and the stop names it
- a package's build fails on: no `boot.yml`, no `budget.tokens`, a skill or a trigg with neither a budget of its own nor a role default, a key outside the five
- `rhx init --mechs crons` on a box with no user timer: exit 0, the crons are skipped and named
- the fix for `rhx init`'s exit 1 on an absent role package ships in this same pr

## .6 one shape for a skill's budget

in the build as in `mech.yml`:

```ts
skills: {
  'git.repo.test': {
    budget: {
      time: {
        wall: 'PT90S',
      },
    },
  },
},
```

`skills.budgets.<name>` is gone.

## .7 `allow.scheduler` is gone

no key lets a run call the os's scheduler. a run that calls `crontab`, `at`, `batch`, `systemd-run`, or
`systemctl --user enable|start` is refused, and the refusal names a cron as the fix. no published role had a use for it.
where `allow` has no other key, `allow` is gone too.

## .8 a run's record

```json
{
  "skill": "skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle",
  "trigg": "cron://PT1H",
  "clone": null
}
```

- `mech`, `kind`, `invoker`, and `wake` are gone from it. the rest of a record (usage, outcome, times) is as it was
- a direct call says `"trigg": "call"`. `clone` is null where a human called, or no clone was near

## .9 the verbs' flags

- `--since` takes an `IsoDuration`: `--since PT24H`, `--since P7D`
- `statistics --by skill|trigg|clone|role`
- `rhx init --mechs hooks,crons,socks` keeps its name: a later release may let it leave out skills too

## .10 glyphs

rhachet's own output has no mascot. `🐚` and `🐢` are the mechanic role's, and stay only in output of the mechanic's own
skills (as `rhx git.release`). rhachet's:

| output | glyph |
|---|---|
| a lookup (`rhx get …`) | `🔭 get …` |
| an init | `🔧 init …` |
| mech verbs, hooks, and quarantines | `🪝` |

## .11 a keeper is a skill, never a trigg

a skill with `keep` is a **keeper**: it leaves a process alive on purpose. (S148, S150, S153; F112 (b); reverses S118 and
S131's "a keep is its own mech")

```yaml
skills:
  use.testdb:
    keep:
      reason: tests in later turns share one postgres
    budget:
      time: # the run alone
        wall: 'PT2M'
      iron: # the run, and what it leaves alive
        cpu:
          rate: 'CORE 1'
        ram:
          size: 'GiB 1'
      proc:
        depth: 'TASK 256'
```

- words: the skill is a **keeper**; what it leaves alive is its **kept process**; the key is `keep`, with one key in it,
  `reason`, required
- triggs are three kinds: `hook`, `cron`, `sock`. `triggs.keep`, `keep://`, and a keep's `{ reason }` source are gone. mech
  kinds are four: skill, hook, cron, sock. every trigg's `source` is an address or the command that gets its events
- **one budget.** `time.*` totals the run and ends with it. `iron.*` and `proc.depth` cap the run and the kept process
  together. a keeper has no budget apart
- **its box**: rhachet makes one box (a systemd slice) per keeper, per worktree, with the same name each time, capped
  before the run starts. the run is inside it, and so is each process it leaves. params make no second box:
  `dev.server --app web` and `dev.server --app admin` share one
- **the skill is written as any shell command is**: `npm run dev &`, or `docker compose up -d --wait`, and it exits. a
  second call runs the skill again, so it must find what is already up, as `up -d` does
- **a container lands in the box with no line in its compose file.** docker's own daemon starts a container, so it would
  land elsewhere. for the length of a keeper's run, rhachet stands in for docker's socket (`DOCKER_HOST`) and names the
  box as each container is created. proven with no root: `rhx mech.container.probe`, way 2. the role writes no
  `cgroup_parent`, and no `RHX_KEEP_SLICE` exists
- a process that still lands outside (another engine, a skill that names docker's socket itself, `npm run start:testdb`
  with no `rhx`, before any keeper made it) is named by the keeper's next run, which finds its box empty or a container
  outside it, and then at that seat's stop. a warn: never refused, never struck
- **a breach after the run**: the kernel ends the kept process at once, with no rhachet process alive. the next rhachet run
  reads the count off the box and writes the strike, on the keeper and the trigg that started it. how the count
  outlives the process: the blueprint's to probe
- **the third strike** shuts the box, then ends all in it, so `restart: always` starts naught there. a `del` opens it
- `rhx roles keepers get|del`: `get` lists each keeper, its reason, what it uses against its caps; `del --skill <s>` ends
  its kept process. `rhx init` ends those of a role or a worktree that is gone
- each keeper is named at boot, at stop, and in `statistics`, with its reason
- a kept process that calls `rhx <skill>` starts a run of its own, with its own budget and strikes
- **the keyrack daemon** is out of this work: `.26`

## .12 no limit without an explicit budget (S152; reverses F23)

- a run has a limit only where someone wrote one: its role's `mech.yml`, or the repo's `.agent/budget.mech.yml`. rhachet
  ships no default, and `rhx init` never writes the repo's file. a key set in neither has no limit
- the repo's file (it was `.agent/mech.yml`) is opt-in. it takes `budget.sum`, `budget.per.default`, and
  `budget.per.maximum`, and covers each role in the repo, those with no `mech.yml` too
- **a skill no budget reaches is still measured**: each run writes its ledger record, so an author prices it from figures.
  it is never struck, cancelled, or auto-quarantined, and a process it leaves is not ended. a quarantine set by hand
  still applies to it
- so an upgrade changes naught for a role with no budgets. the three role daemons and the keyrack daemon go on as they
  were, unstruck; delete each claim that they are killed on day one
- the release gate stays (.5): a published role gets its budgets at its next release
- the cost, said plainly: a storm is stopped only where a budget exists. the six nheuron skills need budgets in their
  roles, or nheuron adds the repo's file
- "every run falls under a budget" is gone as a claim. it is now: every run is measured, and one that a budget reaches is
  capped by it

## .13 what can't be capped is warned about, never refused (S151; reverses the refusal in a001, F11, case 12)

on a box with no delegated cgroup (ci, a container, an ssh login), a run goes on without limits. its record says
`unwatched`, one stderr line names the cause and the fix, and the stop names it once per turn. its hooks run as ever. a
marker still refuses: a quarantine needs no cgroup.

## .14 a lift is always allowed (S151)

`rhx roles mech quarantine get` and `del` pass a quarantined guard, always, so a clone can lift what stops it.

## .16 a broken budget value is ignored; the maximum always caps (S154)

one rule, for each budget value that is mistyped, has no unit, or sits where it may not:

- the skill still runs. only the bad value is ignored, and the stop names it, with its fix, until it is fixed
- the next layer's value binds: the skill's own, then the role's `budget.per.default`, then the repo's
- **a `budget.per.maximum` always caps**, the role's and the repo's, whichever is lower. where no layer sets the key, the
  maximum is the value. a value above it is lowered to it. so "no limit" is true only where no layer sets the key and no
  maximum does either
- a trigg entry whose shape is broken (a key outside the five, no `filter`, a repeat) is skipped whole, since rhachet can't
  tell what it was to run. a trigg entry with a bad budget value still installs
- a `keep` with no `reason`: only the `keep` is ignored. the skill runs under its budget, as any skill does, so a process
  it leaves is an orphan. the stop names the absent reason
- a `mech.yml` that does not parse at all: none of its triggs install, and its skills run under the repo's
  `.agent/budget.mech.yml`, where there is one

## .17 a cap this box cannot keep is warned about, for each key (S151)

`.13` is true key by key too. a disk key on a kernel too old for it, or `io` with no delegation: the skill runs, its other
caps bind, its record names the key that is not kept, and the stop names it once per turn. never skipped, never refused,
and never a word about root.

## .18 what fails a package's build

one list, and each doc that needs it cites this line rather than repeats it: a package's build fails on no `boot.yml`, no
`budget.tokens`, a skill or a trigg that no budget of its role reaches, and on each fault that `rhx init` would ignore or
skip (`.16`, a keeper with no `reason` among them).

## .19 smaller settled facts

- **a cancelled run's record** says `"event": "ran"`, with its `exit` (124), `struck`, `key`, and `value`. the four events
  are `ran`, `refused`, `quarantined`, `skipped`; `cancelled` and `ended` are none of them. `watch` says how it was
  watched: `watched`, `unwatched`, or `lost`
- **between runs, no process of rhachet lives, save two**: the write helper beside a kept process with a disk key, and the
  keyrack daemon
- **the mechanic's example `mech.yml`**: `budget.per.maximum.time.wall` is `'PT90M'`; `git.repo.bundle` has a wall of
  `'PT20M'` and a cpu of `'PT1M'`, which a repo's mod may raise to `'PT90M'`; `git.repo.test` has `iron.cpu.rate: 'CORE 4'`.
  a skill that every clone runs, as `git.crew.poll`, is `role=any`'s
- **per key, the first layer that sets it wins**; only `budget.per.maximum` takes the lower of the role's and the repo's
- a publisher has six rules
- `quarantine set` and `quarantine del` both plan by default, and act only with `--mode apply`
- a guard denies by exit 2, with its reason on stderr. no marker carries a `safety` key

## .20 the constraints were collapsed and renumbered

25 invariants became 19, 13 assumptions became 10, and the 7 guarantees stayed. where each id went:
`../archive/index.of=constraints.v2026_12_29.tsv`.

## .21 a quarantine is per worktree, unless `--scope grove` (S155, S156, F120; amends .3)

- three strikes quarantine one skill, on one trigg, **in the worktree they happened in**. strikes count per worktree too. a
  peer worktree is untouched: its branch has its own version of the skill
- **by hand it is the same** (S156). `quarantine get|set|del` act on the worktree they are run in. `--scope grove`, by hand,
  is the only way to every worktree on the box; `--scope tree` is the default. there is no `--tree` flag
- a printed `del` names no dir: it is run where it was printed. for a grove-wide quarantine it has `--scope grove`
- a `del` with no scope never lifts a grove-wide quarantine: it exits 2 and names the one that would
- the marker: `~/.rhachet/quarantine/repo=ehmpathy/role=prioritizer/skill=eco.burn/trigg=call/tree=<dir,
  percent-encoded>/clone=all.json`; `tree=all` for the grove. all sit in that one dir, so `quarantine get --scope grove`
  lists every one
- boot and stop name the quarantines that reach **this** worktree. `rhx init` drops the markers of a worktree that is gone
- "all clones" still stands inside one worktree: a strike there stops the skill for each clone in it. a clone's own copy of a
  sock is still that clone's alone
- the run ledger: `.28`

## .22 the key is `keeper` (amends .11)

`skills.<name>.keeper.reason`, in the build and in `mech.yml`. `keep` is no key any more. the noun stays **keeper**, and what
it leaves alive stays its **kept process**.

## .23 the cli nests as the domain does (reverses S81, F58)

```
rhx roles
├─ cost
├─ skills  get
│  └─ keepers  get | del
├─ triggs  get                 # all of them
│  ├─ hooks  get
│  ├─ crons  get
│  └─ socks  get
│     └─ event  get | set      # short form: rhx get|set sock://<source>
└─ mech
   ├─ cost | statistics | ledger
   └─ quarantine  get | set | del
```

- the flat forms are gone: no `rhx roles socks`, `crons`, `hooks`, `keepers`. so is the path `rhx roles mech triggs …`, and
  no alias stands in for either
- `rhx roles triggs get` lists every trigg of this worktree, whatever its kind
- `mech` is what spans skills and triggs: cost, statistics, the run ledger, quarantine
- `rhx list` stays as the short form of `rhx roles skills get`; `rhx roles boot cost` stays (F92)
- the brief is now `define.the-cli-nests-as-the-domain-does.md`

## .24 two invariants, said plainly (amends .19)

- `[i011]` **no rhachet process lives just to wait for a trigg.** the os waits. no exception is named, since none waits for a
  trigg: the keyrack daemon answers for keys, and the write helper beside a kept process guards its disk cap
- `[i017]` **only you can post an event, and a bad one never runs.** who: only the box's own user, on this box, never over a
  network. what: it has an `exid`, is small enough, is not a repeat, and is not part of a flood. its text is never run as a
  command

## .25 one tree has every constraint

`.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/inventory.of=constraint._.md`: invariants, assumptions, and guarantees under the same subdomains. the three
indexes point to it.

## .26 keyrack is out, for now (S156; supersedes F104, F116, requirement 36)

the keyrack daemon stays as it is today. it has no budget and no box, takes no strike, and is never quarantined. it is
never ended as an orphan, even where a run's `rhx keyrack unlock` was what started it. a role declares naught for it.

## .27 one os socket per stream, for clones too (S157, F121; reverses the clone's copy in .4, .19, .24)

- **the os binds every sock.** a stream has one socket and one event ledger per tree: `.agent/.socks/<source>.sock` and
  `.agent/.socks/<source>.ledger/`. no clone listens. so the word **copy** is gone for a sock: no "tree's copy", no "clone's
  copy", no `clones/serial=…/.socks/`
- **a registration is for the tree or for a clone.** the repo actor's entries register for the tree, which is **everyone**.
  a clone's actor's entries register for that clone. a role never says which: who carries it decides
- **an event says whom it is for**:

  | set with | for | runs |
  |---|---|---|
  | no `--for-clone` | the tree: everyone | each matched entry of the tree, once. never once per live clone |
  | `--for-clone @:<clone>` | that clone | each matched entry of that clone, for it alone |

  `--for-tree <dir>` still picks which worktree, and naught else. a run that wants each clone told sets one event per clone
- **each event wakes one short `rhx` run**, for a clone too. it checks that the clone is LIVE and that its actor has an entry
  on the stream. if not, the set is refused, exit 2, and names the clones that could take it
- `exid` is one per recipient: one text may go to two clones under one id. the rate limit counts per recipient. one run at a
  time per entry **and per recipient**. the byte cap is the ledger's, so one per stream per tree
- a strike on a clone's event counts for that clone alone, as before; the run's record names the clone. a strike on the
  tree's event counts for the tree
- a kept event whose clone exits before its run: the next wake moves it to the event quarantine, `recipient gone`
- the run still learns whom it serves from `RHX_SOCK_FOR`: `tree`, or the clone's address
- **the install**: `rhx init` and `rhx enroll` write the os unit of each stream that an actor of this tree reads. the unit goes
  once no actor reads it. a unit that can't be written never blocks either one: skipped and named, exit 0
- on a box with no systemd user manager (ci, a container), no sock works, a clone's too: skipped and named, exit 0
- `rhx roles triggs socks get` lists each sock, its socket, and who is registered on it
- `[i011]` needs no boundary case for a clone any more
- the socket that `clone say` uses is another one, and stays as it is

## .28 every read defaults to this worktree (S157, F122; amends .21's last line)

- `rhx roles mech cost`, `statistics`, and `ledger` read this worktree. `--scope grove` reads every worktree on the box
- **the run ledger is one per box**: `~/.rhachet/ledger/<date>.jsonl`, with one disk cap. each record names its `tree`. it is no
  longer at the git common dir
- so assumption `a008` is gone, its number retired. a ledger that can't be written never stops a run (`[i013]`)
- a fresh worktree has no figures: `cost` says so, and names `--scope grove`

## .29 requirements 28 to 45 are pointers now (S157)

the constraints are the one source. the 18 entry files go; each keeps its number and title as one line in
`inventory.of=requirements._.md`, with the ids that carry it:

| # | carried by |
|---|---|
| 28 a budget caps disk use | `g001`, `i008`, `a004` |
| 29 every trigg declares in one frame | `i015` |
| 30 a sock filters its events | `i019` |
| 31, 45 a keeper is a skill, in one box | `i010` |
| 32 a role's cost, whole or in halves | `g004` |
| 33 a `repo=.this` role declares its own | `i015`, `g001` |
| 34 a sum, a default, a maximum | `i003`, `i004`, `i005` |
| 35 a sock's source is a command | `g007` |
| 36 the keyrack daemon stays as it is | `i010` |
| 37 what fails a release | `g008` (new) |
| 38, 40 a quarantine, and its lift | `i009`, `g003`, `g004` |
| 39 enrollment is never blocked | `i020` (new) |
| 41 whom a fault blocks | `i021` (new) |
| 42 one address each | `i002` |
| 43 no limit unless written | `i003`, `i013` |
| 44 what can't be capped is warned about | `a001`, `i001`, `i016` |

no rule may be lost: each bullet of the 18 files is in a constraint, or in a brief of `.31`, before its file goes. the 18 as
they were: `../archive/requirements.v2026_12_29.before-collapse/`. 1 to 27 are on main, and stay as they are.

## .30 three new constraints

- `[i020]` **no fault ever blocks an enrollment.** `roles.mech`, `case=i020-no-fault-ever-blocks-an-enrollment`. from
  requirement 39
- `[i021]` **a fault blocks only the one who can fix it.** `roles.mech`,
  `case=i021-a-fault-blocks-only-the-one-who-can-fix-it`. from requirement 41. its table per fault:
  `define.who-a-fault-blocks.md` (.31)
- `g008` **what fails a role package's build.** `roles.mech.budget.layer`,
  `case=g008-what-fails-a-role-packages-build`. surface: `rhx repo introspect`; consumer: role authors. from requirement 37.
  it is the one list; `.18` and every doc cite it

`[i012]` is now `case=i012-a-trigg-exists-exactly-while-its-role-is-carried`. so: 21 invariants, 9 assumptions, 8 guarantees.

## .31 the mech briefs, condensed (S157)

all under `.agent/repo=.this/role=any/briefs/behavior/`:

```
domain=roles.mech/
├─ catalog.of=mech._.md                      # an index: ~120 lines
├─ define.the-cli-nests-as-the-domain-does.md
├─ define.who-a-fault-blocks.md              # new: the one table of faults
├─ howto.declare-a-mech.md
└─ howto.recover-when-rhachet-is-at-fault.md
domain=roles.mech.budget/                    # new
├─ define.mech-yml-layers.md                 # new: the build, mech.yml, a mod, the repo's file, which wins
├─ define.strike-and-quarantine.md           # new: what strikes, the third strike, scope, the lift, the marker
└─ philosophy.a-budget-ratchets-practice.md  # moved in from briefs/
domain=roles.mech.skills/catalog.of=mech.kind=skill.md
domain=roles.mech.skills.keepers/define.keeper.md
domain=roles.mech.triggs/                    # as they are
domain=roles.mech.triggs.{hooks,crons,socks}/catalog.of=mech.kind=<kind>.md
```

- **one home per fact**; every other brief says it in a few words, or links it
- **one section order for skill, keeper, hook, cron, sock**: `what starts it · who waits · lifetime`, then `.the declaration`,
  `.when to choose it`, `.the rules`, `.its budget`, `.example`. a section one kind alone needs comes after `.the rules`
- each brief shows its sample once, in typescript; `howto.declare-a-mech.md` shows the `mech.yml` it renders to
- **no route-only id in a brief**: no `F47`, no `S155`, no `[i011]`. the route closes, and the briefs stay. say the reason in
  words
- `inventory.of=brief*` (22 files) go. what is still owed is one short list in the route: `briefs.owed.md`, beside this sheet

## .15 the smaller fixes

`review.incoherences-and-omissions.md`, A1 to A26, each with its fix. where an entry there says `reported`, read its
source first; if the gap is not real, leave the doc and say so. A5 and A6 together: three strikes; the window is one hour,
or three ticks of the cron where that is longer; no key sets it. A11 and A12 are settled by .11.
