# define.the-cli-nests-as-the-domain-does

> **the tree a reader types is the tree the domain has. a hook, a cron, and a sock sit under `triggs`; a keeper sits under
> `skills`; what spans both sits under `mech`.**

```
rhx roles
├─ cost                        # what each role costs: its boot, and its mechs
├─ skills  get                 # the work; `rhx list` is short for it
│  └─ keepers  get | del       # skills that leave a process alive: each reason and use; `del` ends its kept process
├─ triggs  get                 # every trigg of this worktree
│  ├─ hooks  get               # on a brain event
│  ├─ crons  get               # on a schedule: next tick, last run
│  └─ socks  get               # on a stream: its socks, their skills and copies
│     └─ event  get | set      # short: rhx get|set sock://<source>
└─ mech
   ├─ cost | statistics | ledger
   └─ quarantine  get | set | del
```

`rhx roles boot cost` shows the boot half of `cost` alone, and `rhx roles mech cost` the mech half (F92).

## .why

- **one picture.** `roles.mech.triggs.socks` in the code is `rhx roles triggs socks` on the cli. a reader who knows one finds
  the other
- **the tree teaches.** a list of peers says a cron and a skill are alike; the tree says one is what runs the other, and a
  keeper is a skill
- **`triggs get` answers a real question**: what runs in this worktree on its own?
- **depth costs little.** what is typed most is short already: `rhx get|set sock://<source>`, `rhx get cron://PT1H`,
  `rhx list`

`mech` leads the path in the code and not on the cli, since every skill and trigg is a mech, so the word would tell a reader
naught. on the cli it names only what spans them.

## .where a new verb goes

| the verb is about | it goes under |
|---|---|
| one kind of trigg | `rhx roles triggs <kind>` |
| every trigg | `rhx roles triggs` |
| skills, or keepers alone | `rhx roles skills`, `rhx roles skills keepers` |
| skills and triggs both: what they cost, or what stops them | `rhx roles mech` |

## .bounds

- one path per command: no flat form (`rhx roles socks`) and no `rhx roles mech triggs …`. the short forms above are the only
  aliases
- a skill, a keeper too, runs as `rhx <skill>`; installs stay with `rhx init`
- `mech.yml` groups the same way: `skills:`, and `triggs:` with `hook`, `cron`, and `sock`

⇒ see also: `catalog.of=mech._.md`, beside this brief, `.the verbs`
