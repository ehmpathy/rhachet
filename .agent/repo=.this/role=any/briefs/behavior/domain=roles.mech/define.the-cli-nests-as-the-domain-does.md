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
│  ├─ crons  get               # on a schedule: next tick, last invocation
│  └─ socks  get               # on a stream: each sock, its socket, and who is registered on it
│     └─ event  get | set | del  # short: rhx get|set|del sock://<source>
└─ mech
   ├─ cost | statistics | ledger
   └─ quarantine  get | set | del | snooze
```

`rhx roles boot cost` shows the boot half of `cost` alone, and `rhx roles mech cost` the mech half.

## .why

- **one picture.** `roles.mech.triggs.socks` in the code is `rhx roles triggs socks` on the cli. a reader who knows one finds
  the other
- **the tree teaches.** a list of peers says a cron and a skill are alike; the tree says one is what runs the other, and a
  keeper is a skill
- **`triggs get` answers a real question**: what runs in this worktree on its own?
- **depth costs little.** what is typed most is short already: `rhx get|set|del sock://<source>`, `rhx get cron://PT1H`,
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

## .the flags and the lookup

- `rhx get <address>` answers for every kind. for a cron and a sock it gets their ticks or events (`--output echo`); bare,
  it shows what runs on it, each one's last outcome, and its quarantines. for a cron and a sock it shows an invocation that is alive too, and since
  when. `rhx get cron://<duration>` adds its last and next tick:

  ```
  🔭 get hook://brain.onStop
     └─ triggs
        ├─ skill://repo=bhrain/role=driver/skill=route.drive · last ended, 3m ago · wall 0.4s
        └─ skill://repo=ehmpathy/role=mechanic/skill=tide.watch · quarantined · last ended, 2h ago · wall 2s
           └─ quarantined          # below it: where, since when, why, by whom, and the `del` that lifts it
  ```

- `--since` takes an `IsoDuration`: `--since PT24H`, `--since P7D`. `statistics --by skill|trigg|clone|role`
- `cost`, `statistics`, and `ledger` read this worktree; `--scope grove` reads every worktree on the box
- `rhx roles mech ledger --invocation <invocation>` prints one invocation's record, then what it printed, from anywhere on the box. each message that speaks of a cron's, a sock's, or a keeper's invocation prints it; no copy is kept of what a call or a plain hook printed
- `rhx init` installs every hook, cron, and sock by default (`--mechs hooks,crons,socks`). `--mechs crons` syncs that kind and touches no other. `--mechs -crons`
  takes that kind away and remembers it, till an init that names it; a bare one leaves it out, and says so. `--mechs -socks` after it adds to that: both stay out. `--mechs -hooks` leaves each hook where it is, and says so. the
  flag keeps its name, since a later release may let it leave out skills too. the older `--hooks` is still taken, and reads as a bare init. `rhx upgrade`
  installs all three kinds too
- a skill, a keeper too, runs as `rhx <skill>`; its bare name works where one role has it
- glyphs: rhachet's own output has no mascot. a lookup is `🔭`, an init is `🔧`, and what speaks of mechs is `⚡`: costs, the
  ledger, quarantines, keepers, crons, and socks. `🪝` is for hooks alone: the hook sync and the dispatcher. `🐚` and `🐢` stay in the mechanic's own skills

⇒ see also: `catalog.of=mech._.md`, beside this brief
