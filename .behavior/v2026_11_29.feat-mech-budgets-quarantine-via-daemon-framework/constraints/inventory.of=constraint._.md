# inventory.of=constraint — mech budgets and quarantine

> every constraint of this behavior in one tree, by the part of `roles.mech` it belongs to.

| prefix | kind | kept by | its index |
|---|---|---|---|
| `i` | invariant | rhachet, inside | `inventory.of=invariant._.md` |
| `a` | assumption | the world; a break is absorbed or named | `inventory.of=assumption._.md` |
| `g` | guarantee | rhachet, for those who build on it | `inventory.of=guarantee._.md` |

## .the tree

```
roles.mech
├─ i001  no mech needs root
├─ i002  every skill and every trigg has one address
├─ i020  no fault ever blocks an enrollment
├─ i021  a fault blocks only the one who can fix it
│
├─ skills
│  └─ keepers
│     ├─ i010  naught a budgeted invocation starts outlives it, unless its skill is a keeper
│     ├─ a006  a mech does not evade on purpose
│     └─ a011  docker is the user's own
│
├─ triggs
│  ├─ i011  no rhachet process lives just to wait for a trigg
│  ├─ i012  a trigg exists exactly while its role is carried
│  ├─ i015  every trigg has one closed shape
│  ├─ a003  the user's systemd manager runs the units
│  ├─ hooks
│  │  ├─ i016  a guard fails closed
│  │  └─ a005  the brain-cli keeps its hook contract
│  ├─ crons
│  │  └─ g006  a cron runs its skill once per tick, one invocation at a time
│  └─ socks
│     ├─ i017  only you can post an event, and a bad one never runs
│     ├─ i018  a kept event is never lost, nor run twice
│     ├─ i019  an event runs each entry that matches it, and no other
│     ├─ a009  a publisher reuses an exid for a redelivery
│     └─ g007  the sock declaration, the event line, and the set are stable
│
└─ budget
   ├─ layer                  who sets a limit
   │  ├─ i003  an invocation is capped only where someone wrote a cap
   │  ├─ i004  a budget set is coherent
   │  ├─ i005  live invocations fit every cap above them
   │  ├─ i006  a cost lands on the skill and the trigg that ran it
   │  ├─ g001  mech.yml keys and units are stable
   │  └─ g008  what fails a role package's build
   ├─ watch                  an invocation, live
   │  ├─ i007  a breach cancels the invocation
   │  ├─ a001  each seat runs where rhachet can set limits
   │  ├─ a002  the kernel keeps cgroup limits true
   │  ├─ a004  the kernel confines and counts an invocation's writes
   │  ├─ a010  the invoker lives through its invocation
   │  └─ g002  a breach is cancelled and struck
   ├─ strike
   │  └─ i008  a breach of its own budget is one strike
   ├─ quarantine
   │  ├─ i009  the third strike quarantines, in its worktree, until a del
   │  ├─ a007  a small local write lands whole
   │  └─ g003  a quarantined skill is refused, and the refusal names the del
   ├─ ledger
   │  ├─ i013  one mech ledger record per invocation
   │  ├─ i014  rhachet's own ledgers stay within their disk caps
   │  ├─ a012  the journal keeps what an invocation writes
   │  └─ g005  the ledger record's shape
   └─ report
      └─ g004  the mech verbs and their exit codes
```

21 invariants, 11 assumptions, 8 guarantees. the numbers run through each kind, never through a branch; `a008` is retired. what each part owns:
`../1.vision.domain._.md`.

each entry's file: `inventory.of=<kind>.subdomain=<subdomain>.case=<number>-<slug>.md`.
