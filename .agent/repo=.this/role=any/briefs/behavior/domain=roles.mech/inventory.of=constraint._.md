# inventory.of=constraint — mechs, their triggs, and their budgets

> every constraint of `roles.mech` in one tree, by the part it belongs to. a proof test cites its number: `given('[i007] …')`.

| prefix | kind | kept by | its index |
|---|---|---|---|
| `i` | invariant | rhachet, inside | `inventory.of=invariant._.md` |
| `a` | assumption | the world; a break is absorbed or named | `inventory.of=assumption._.md` |
| `g` | guarantee | rhachet, for those who build on it | `inventory.of=guarantee._.md` |

## .the tree

```
roles.mech                    true of skills, triggs, and budgets alike
├─ i001  no mech needs root
├─ i002  every skill and every trigg has one address
├─ i020  no fault ever blocks an enrollment
├─ i021  a fault blocks only the one who can fix it
│
├─ skills                     the work
│  └─ keepers                 a skill that leaves a process alive on purpose
│     ├─ i010  naught a budgeted invocation starts outlives it, unless its skill is a keeper
│     ├─ a006  a mech does not evade on purpose
│     └─ a011  docker is the user's own
│
├─ triggs                     what sets a skill to work
│  ├─ i011  no rhachet process lives just to wait for a trigg
│  ├─ i012  a trigg exists exactly while its role is carried
│  ├─ i015  every trigg has one closed shape
│  ├─ a003  the user's systemd manager runs the units
│  ├─ hooks                   on a brain event
│  │  ├─ i016  a guard fails closed
│  │  └─ a005  the brain-cli keeps its hook contract
│  ├─ crons                   on a schedule
│  │  └─ g006  a cron runs its skill once per tick, one invocation at a time
│  └─ socks                   on a stream
│     ├─ i017  only you can post an event, and a bad one never runs
│     ├─ i018  a kept event is never lost, nor run twice
│     ├─ i019  an event runs each trigg that matches it, and no other
│     ├─ a009  a publisher reuses an exid for a redelivery
│     └─ g007  the sock declaration, the event line, and the set are stable
│
└─ budget                     what an invocation may use
   ├─ layer                   where a limit is declared, and which one wins
   │  ├─ i003  an invocation is limited only where someone wrote a limit
   │  ├─ i004  a budget set is coherent
   │  ├─ i005  live invocations fit every limit above them
   │  ├─ i006  a cost lands on the skill and the trigg that ran it
   │  ├─ g001  mech.yml keys and units are stable
   │  └─ g008  what fails a role package's build
   ├─ watch                   an invocation while it is live, and its cancel at a breach
   │  ├─ i007  a breach cancels the invocation
   │  ├─ a001  each seat runs where rhachet can set limits
   │  ├─ a002  the kernel keeps cgroup limits true
   │  ├─ a004  the kernel confines and counts an invocation's writes
   │  ├─ a010  the invoker lives through its invocation
   │  └─ g002  a breach is cancelled and struck
   ├─ strike                  which acts strike
   │  └─ i008  a breach of its own budget is one strike
   ├─ quarantine              the third strike, its reach, and its lift
   │  ├─ i009  the third strike quarantines, in its worktree, until a del
   │  ├─ a007  a small local write lands whole
   │  └─ g003  a quarantined skill is refused, and the refusal names the del
   ├─ ledger                  one record per invocation, and what it printed
   │  ├─ i013  one mech ledger record per invocation
   │  ├─ i014  rhachet's own ledgers stay within their disk limits
   │  ├─ a012  the journal keeps what an invocation writes
   │  └─ g005  the ledger record's shape
   └─ report                  what a human reads of it
      └─ g004  the mech verbs and their exit codes
```

21 invariants, 11 assumptions, 8 guarantees. the numbers run through each kind, never through a branch; `a008` is retired, and never reused.

## .where each one is

`behavior/domain=<part>/inventory.of=<kind>.case=<number>-<slug>.md`, beside the other briefs of its part. so
`domain=roles.mech.budget.strike/` has `[i008]`, and one glob over `domain=roles.mech.budget.*` reads all that binds a budget.

## .what an older reference points to

each was first written on the route `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/`. there, and nowhere else:

- `F<n>`, a call made on the way, with what it was weighed against: `.fulcrums/`
- `case=<n>` in a `.demo`, a worked experience: `1.vision.experience.case=<n>.*.md`
- `1.vision.domain.object=RoleTrigg.md`, each key of a trigg
- a number from before 2026-12-29: `archive/index.of=constraints.v2026_12_29.tsv`
