# g005 — the mech ledger record shape

## .promise

`rhx roles mech ledger --output json` emits one json object per record of the mech ledger of the box (`[i013]`), those of this worktree, or of every worktree with
`--scope grove`. one kind is on record and never emitted: `upkeep`, which no one invoked. `rhx roles mech statistics` totals it (F387).
each record has, whatever its kind:

| field | says |
|---|---|
| `kind` | `invocation` · `keeper-stop` · `quarantine` · `ticks-missed` · `event-refused`, as `[i013]` lists. it says which of the fields below are there (F340) |
| `occurredAt` · `observedAt` | when it was so, for an invocation as it ended; and when rhachet learned of it, and wrote this. the two are apart where a fact is found late, as a kill of the night that is read by day; and alike where no one can say when it was so (F348) |
| `tree` | the worktree it was in |

**an `invocation`**, one time a skill was invoked:

| field | says |
|---|---|
| `slug` | the invocation's own name, so it is counted once. one that was refused has it too |
| `invoked.skill` · `.trigg` · `.invoke` · `.trigg8` | what was invoked, on what (an address, or `call`), by which trigg, and that trigg's own slug, `<trigg8>`: 8 characters, so two triggs of one skill are told apart. a direct call has neither of the last two, and a hook has no `.trigg8` |
| `invoker.actor` · `.clone` | who invoked it; both null for a human |
| `outcome.how` | `ended` · `cancelled` · `refused` · `timedout` · `lost` (its watch died) |
| `outcome.watch` | `watched`, or `unwatched` where no limit could be set |
| `outcome.exit` · `.loss` | of one that `ended`: the skill's own code; and `host-kill` where the kernel ended a process of it at no limit of ours, else null |
| `outcome.cause` · `.spentBy` | of one that was `cancelled`: the budget key it broke, or, in one word of a closed list, what else ended it: `role-spent`, `repo-spent`, `box-kill`, `interrupted`. `.spentBy` is there for a full sum alone: whether it was spent by itself or by its peers |
| `outcome.cause` | of one that was `refused`: why, in one word of a closed list, such as `quarantined` or `skill-full` |
| `strike.kind` | the strike it left: `invocation`, with the `key` it broke, what it `used`, and the `limit`; or `orphan`, for processes it left alive, which `report.cleanup.left` names. `strike` is null where it left none |
| `waited` | how long it stood in line for a place in a width or a sum, before it ran or was refused |
| `report` | null where it never began. else the fields below |
| `overhead.time.cpu` · `.iron.ram.size.max` | what the watch itself used for this record, its ram the most at once. null where no part of the watch worked on it, as for an unwatched call. an unwatched hook still has its settler's (F339) |

its `report`:

| field | says |
|---|---|
| `used.time.wall` · `.time.cpu` · `.proc.width` · `.proc.depth.max` | what it used by itself, in a keeper's box too. each figure of a record is named as its key is in a budget (F347) |
| `used.iron.ram.size.max` · `.cache` | the most ram at once, file cache in it; and how much was file cache as the invocation ended |
| `slowed.byBudget` · `.byBox` | how long it was slowed by its own rates, per key; and how long it wanted a cpu and had none: how loaded the box was |
| `cleanup.left` · `.freed` | the program of each process it left; and the ram and tasks still in use at the moment the watch ended it, null where the watch ended naught |
| `unkept` | each budget key this box could not keep |
| `around.sums` | how full the role's and the repo's `budget.sum` were as the invocation ended, set or not: whose worktree's they are, another than `tree` where an invocation there invoked this one; whose sum each is, which of the kernel's nodes was read, the use of its ram, its cpu, and its width, null for one that was not measured, and the most ram that node ever had. a node is new after a reboot, so its most is compared with none but its own. all that is in that sum is counted, skills of other roles invoked there and what keepers keep up among it. null where no limit could be set |
| `around.box` | the keeper's box it ran in, as the invocation ended, with all that is kept up there: which of the kernel's nodes, its ram and its processes, each as it was and the most since that node was made, how much of the ram was file cache, the cpu it has burned since then, and how long its cpu rate has slowed it. null for any other invocation |
| `used.iron.disk` · `around.disk` | how full the skill's own dir was; and the two disk sums over it, each by size and by rate: always of that skill's role and repo, in `tree`, whoever invoked it. null for an invocation with no disk key of its own |
| `around.load1` | the box's load, for a reader alone |

**each other kind:**

| kind | has |
|---|---|
| `keeper-stop` | `slug`, the breach's own name · `invoked`, the skill and the trigg that filled its box · `strike`, for a breach of its own, or `cause`, for one that was not its own: a full sum, or `host-kill` · `box`, as above · `freed` · `overhead` |
| `quarantine` | `act`: `struck`, where its strikes set it, `set`, by hand, or `lifted` · `order`, whom it refuses: `skill`, `trigg`, `tree`, `clone`, null for every one · `by`, whoever did it, or whose invocation had the last strike |
| `ticks-missed` | `invoked`, the skill the ticks were for · `missed`, how many ticks · `cause`, `last-invocation-alive` or `no-wake` |
| `event-refused` | `trigg`, the sock · `invoked`, the trigg it was kept for, null where none had matched · `cause`, in one word of a closed list, such as `no-exid` |

```json
{
  "kind": "invocation",
  "occurredAt": "2026-12-29T[time 1]",
  "observedAt": "2026-12-29T[time 2]",
  "tree": "/home/camper/git/ehmpathy/rhachet",
  "slug": "5c1e07aa-81224098117-40533",
  "invoked": {
    "skill": "skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle",
    "trigg": "cron://PT1H",
    "invoke": "rhx git.repo.bundle",
    "trigg8": "1f3c9a02"
  },
  "invoker": {
    "actor": null,
    "clone": null
  },
  "outcome": {
    "watch": "watched",
    "how": "ended",
    "exit": 0,
    "loss": null
  },
  "strike": null
}
```

a kind, a field, or a word of a closed list may be added in a minor; none is renamed or removed outside a major.

## .exclusions

- the path and file layout of the mech ledger; read it through the verb
- how long records are kept
- the whole text of a long call: a field may be cut, and then ends in `…`; a `tree` past its most is its short hash

## .proof

an acceptance test that brings about one record of each kind above, with an `invocation` on each kind of trigg and by a direct call, and parses each against the
field list of its kind
