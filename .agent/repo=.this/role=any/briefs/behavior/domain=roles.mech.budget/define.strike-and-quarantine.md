# define.strike-and-quarantine

> **an invocation is what is measured, struck, and quarantined: never the trigg, and never a process the invocation talks to.** three
> strikes quarantine one skill on one trigg, in the worktree they happened in.

## .what strikes

- one cancel writes one strike: the key, what was used, and the limit. a strike belongs to a skill and a trigg
- a key that `cancel`s or `refuse`s strikes. a rate (`iron.cpu.rate`, `iron.disk.rate`) slows an invocation to it and strikes no one
- a breach of `budget.sum` ends the invocation unstruck
- an invocation no budget reaches is measured, never struck, cancelled, or auto-quarantined; a quarantine set by hand still applies
- a flood above a sock's event rate is refused and recorded; it strikes no one
- a leftover process of a skill that is no keeper is ended as an orphan, and struck on `orphan`. for a package's skill, the message prints the
  mod that says `keeper` of it
- a breach in a keeper's box is one strike on the keeper, on the trigg that found the box empty and filled it, however many processes it ended
- a host that runs out of ram strikes no one, and its kill is recorded as `host-kill`. a sock event it ended has had a bad try
- budget, retries, and "one invocation at a time" belong to a trigg. strikes and quarantine belong to a skill at the address that ran it: two
  triggs of one skill on one sock have a budget each, yet share their strikes
- a sock event whose invocation is cancelled is retried alone, to 3 tries; a cancel that a retry follows strikes no one, and the
  last try strikes once. an event that always fails costs its skill one strike
- an invocation of many sock events that goes wrong strikes no one for a key it broke: they go on in invocations a tenth as large, till the bad one is alone, or till every part fails, which is an outage. a
  process that any event's invocation leaves strikes at once, since no event is at fault for it
- a bad sock event reads `failed`; only a skill is ever quarantined
- an invocation that a person ends by ctrl-c, or whose invoker is gone, strikes no one. where a budget reaches it, it is ended whole; where none does, it
  ends as it does today. ctrl-z strikes no one either: the clock of `time.wall` stops till `fg`

## .who is told of a strike

| what ran it | who reads it |
|---|---|
| a call | its invoker, on stderr, at once |
| a hook, a cron, or a sock | no invoker is there. so the next stop of a clone that carries the role is refused with the same words, once: the key, what was used, the limit, the fix, how many are left, and when it was. any stop, a turn's later ones too, since three strikes may fit in one turn; a boot, where one comes first. a stop hook's strike refuses that very stop |
| any of them, a call too: a breach in a keeper's box | the same, since the invocation that finds it may be another skill's |

- each strike is told once, save one that a newer strike has left behind, out of the window. the quarantine is told at the very next stop after the third, and then at boot and once per turn till a `del`, or till it is snoozed
- a quarantine set by hand is told to each clone once: at its boot, or at its next stop where it was up already. after that, only a call of the skill says it
- so no turn ends with a hook's strike, or its quarantine, untold. three with no stop between are told as the quarantine alone
- a clone enrolled with `-p` is told none of it, since a refused stop would cost its one answer. the next clone here is

## .the third strike

three strikes in one window quarantine one skill on one trigg, for every clone in that worktree.

- the window is one hour, or three ticks of the cron where that is longer, from the first strike to the third, whenever each was found. no key sets it, and none widens it. an hourly
  cron strikes out in three hours
- a strike in a worktree counts there alone: each worktree has its own branch, so its own version of the skill
- the third strike of a keeper shuts its box, then ends all in it, so a process with `restart: always` starts naught there
- a quarantined skill never starts. its invoker is told two paths out: the refusal leads with `rhx roles mech cost`, and each
  `del` it prints names the `--trigg`, and the `--clone` or `--scope grove` where one is set. a mod that grants budget
  comes last, with a measured figure in its `reason`; for a skill at its role's maximum, the upstream path alone
- `git.repo.bundle` quarantined on `cron://PT1H` still runs when called by hand

## .the reach

| selector | takes |
|---|---|
| `--skill` | the address, or the skill's bare name where only one role has it |
| `--trigg` | what ran it: `hook://brain.onStop`, `cron://PT1H`, `sock://github.events`, or `call` for a direct call |
| `--clone` | `@:<clone>` |
| `--scope` | `tree`, the worktree you are in, by default; `grove`, every worktree on the box |

- a quarantine is picked by skill, trigg, and clone, in any mix; one left out means all
- it reaches this worktree. a peer worktree is untouched. `--scope grove`, by hand, is the only way to every worktree on the
  box; there is no `--tree` flag
- "all clones" stands inside one worktree: a strike there stops the skill for each clone in it. a strike on a clone's own
  event counts for that clone alone
- boot and stop name the quarantines that reach this worktree

## .by hand

```
rhx roles mech quarantine set --skill git.repo.test --reason 'flaky until fixed' --mode apply
rhx roles mech quarantine del --skill git.repo.test --trigg cron://PT1H --mode apply
rhx roles mech quarantine get --scope grove
```

- `set` needs `--skill` or `--trigg`, and takes `--reason '<why>'`. any actor may `set` or `del`
- `set` and `del` plan by default, and act only with `--mode apply`
- a clone's exit runs a recorded `del` of what was set for it alone. what it set for the whole worktree outlives it
- a printed `del` names no dir: it is run where it was printed

## .the snooze

someone is on the fix, and each turn's stop still names the quarantine? quiet that one reminder:

```
rhx roles mech quarantine snooze --skill git.repo.test --trigg cron://PT1H --for PT15M --reason '@:mechanic is on it'
```

- it acts at once, and lapses by itself: `PT15M` where `--for` is left out, `PT30M` at most. longer is refused: snooze it again later
- it quiets the stops of every clone in this worktree, for that quarantine alone, one of the whole grove too. the skill stays quarantined, and each call is refused
- a boot and `quarantine get` still name it, with who snoozed it, till when, and the reason
- as it lapses, the next stop tells the quarantine again. a `del` ends it, and a newer quarantine isn't quieted by it
- the stop's own text prints this command, filled in. no other notice can be snoozed: each has a cure to run now

## .the lift

- `del` lifts it, from any actor, for any kind of skill or trigg. `del --skill x` lifts all of x in this worktree
- `get`, `del`, and `snooze` always pass a quarantined guard, so a clone can lift what stops it. where its strikes quarantined it, a read and an edit
  that mend it pass too; where a person did, by hand, they don't
  (`../domain=roles.mech.triggs.hooks/catalog.of=mech.kind=hook.md`)
- a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one. a `del` with no scope never lifts a
  grove-wide quarantine: it exits 2 and names the one that would. where there is one of its own too, that one lifts, and the
  wider is named
- the strikes clear with the lift, and the next invocations are watched as ever
- a marker that will not parse reads as quarantined; `del` removes it, whatever its bytes
  (`../domain=roles.mech/howto.recover-when-rhachet-is-at-fault.md`)
- a guard denies by exit 2, with its reason on stderr. no marker carries a `safety` key

## .the marker

a file, one per quarantine, in the worktree it is of:

```
.agent/.cache/repo=rhachet/skill=mech/quarantine/repo=ehmpathy/role=prioritizer/skill=eco.burn/trigg=call/clone=all.json
```

- what a selector leaves out is written `all`. one of the whole grove is on the same path under `~/.rhachet/quarantine/`, which also has a link to each worktree that had one, so `quarantine get --scope grove` lists every one
- the trigg's uri is percent-encoded in the path
- a quarantine needs no cgroup, so a marker refuses on any box
- so a worktree's markers go as it is deleted, and move as it is moved. `git clean -fdx` there takes them too: a skill that strikes had stopped runs again, under its budget, till three more

## .the mech ledger

one stream per box, with one disk limit: `~/.rhachet/ledger/<date>.jsonl`. every invocation appends one record, a refused one too,
under or over a budget, and under none at all. a ledger that cannot be written never stops an invocation.

```ts
{
  kind: 'invocation',
  occurredAt: '2026-12-29T[time 1]',
  observedAt: '2026-12-29T[time 2]',
  tree: '/home/camper/git/ehmpathy/rhachet',
  slug: '5c1e07aa-81224098117-40533',
  invoked: {
    skill: 'skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle',
    trigg: 'cron://PT1H',
    invoke: 'rhx git.repo.bundle',
    trigg8: '1f3c9a02',
  },
  invoker: {
    actor: null,
    clone: null,
  },
  outcome: {
    watch: 'watched',
    how: 'ended',
    exit: 0,
    loss: null,
  },
  strike: null,
}
```

`kind` says what the record tells of, and so which fields it has:

| kind | tells of |
|---|---|
| `invocation` | one time a skill was invoked, whatever invoked it, refused ones too |
| `keeper-stop` | what a keeper kept up was ended by no invocation of its own: a breach of its box, which strikes; or a full sum or a full host, which doesn't |
| `quarantine` | one that was `set` or `lifted`, and by whom |
| `ticks-missed` | ticks of a cron that invoked no skill, as its last invocation was alive or no wake came, and how many |
| `event-refused` | an event that a sock turned away, or gave up, with no skill invoked |
| `upkeep` | the watch's own work, for no one invocation, by its task: a `wake`, the `notices` of a stop, a `compile` |

- `occurredAt` is when it was so; `observedAt`, when rhachet learned of it: hours later for a kill of the night. `--since` goes by the first
- an invocation's `outcome.how` is one of five: `ended`, by itself, with its `exit`; `cancelled`, its `cause` a key or one word for what else ended it; `refused`, with a
  `cause` such as `quarantined` or `skill-full`; `timedout`; and `lost`, where its watch died. `watch` is `watched` or `unwatched`
- `strike` is the strike it left, or null: the `key`, what was `used`, and the `limit`; or `kind: 'orphan'`, for a process left alive. it is apart from the outcome, since an invocation may end well and leave a process
- `slug` is its own name, which `ledger --invocation <invocation>` takes
- `invoked.trigg` is `call` for a direct call. `invoker` is all null where a human called, or no clone was near. `tree` is the worktree it ran in
- one that began has a `report` too: what it `used`, what `slowed` it, what the `cleanup` found, and how full it was `around` it. `overhead` is what the watch itself used
- `cost`, `statistics`, and `ledger` read this worktree; `--scope grove` reads every worktree on the box. a fresh worktree has no
  figures: `cost` says so, and names `--scope grove`
- at its disk limit the ledger drops its oldest records, unstruck

⇒ see also: `define.mech-yml-layers.md` · `../domain=roles.mech/define.who-a-fault-blocks.md`
