# domain.term.choice.reason: sock

## .etymology

`sock`, clipped from socket: the stream is a unix socket, and a trigg on it invokes a skill. the clip parts it
from `term=socket` (a clone's dispatch channel). `subscription` names what a trigg is for, and
prose may say it; the word for the stream, in a field or a file, is `sock`.

## .disputes

### dispute: who keeps the upstream feed — raised 2026-11-30 — status: RESOLVED (downstream)

- claim = a sock keeps the upstream feed itself: it dials a websocket, relays a webhook, or polls a
  queue, so role code never builds a wait
- counter = then rhachet sits on the path of every upstream: its uptime, protocol drift, and poll
  bugs become rhachet's, and rhachet turns from an adapter framework into a dependency
- resolution = a trigg is the role's subscription to events set into a sock's socket. the upstream feed
  is downstream's: a publisher (a keeper, or a cron that drains a queue) sets each event in

### dispute: `subscription` as a forbidden synonym — raised 2026-12-02 — status: RESOLVED (allowed in prose)

- claim = forbid `subscription`, since rhachet does not subscribe to the upstream
- counter = a sock is how a role subscribes to a class of events; the word names its purpose, as
  `schedule` names a cron's
- resolution = prose says a sock is a subscription and a cron a schedule; `sock` stays the name of
  the mech

### dispute: source contracts (`from:`, `onlylive`, `buffered`, adapters) — raised 2026-12-02 — status: RESOLVED (none)

- claim = rhachet declares source tiers, a supplier ships an adapter per tier, and rhachet runs them
- counter = it overfits the declaration, and puts rhachet back on the upstream's path. buffered and
  only live are patterns a publisher picks, not schema
- resolution = no tier and no adapter. a publisher buffers or replays from its own watermark; the ledger
  dedupes on `exid`. a sock does name a `source`, but that is a local socket, never an upstream (next)

### dispute: one name, or a `source` and a `filter` — raised 2026-12-28 — status: RESOLVED (`source` + `filter`)

- claim = one name stands for both the trigg and the socket a sender writes to
- counter = then one socket serves one trigg, so a role that reacts to two kinds of event branches inside
  one skill, under one budget and one quarantine. a hook already parts these: its event, its filter, its
  invoke
- resolution = `source` names the socket. several triggs may read one sock, each with a `filter` over the event's
  `kind`. a trigg has no name of its own (2026-12-29): it is told apart by its `source` and `invoke`

### dispute: `BrainSockAdapter` or `RoleSockAdapter` — raised 2026-12-02 — status: RESOLVED (neither)

- claim = name the adapter as `BrainHooksAdapter` is named
- counter = with no source contracts left, no adapter remains to name
- resolution = no adapter; a publisher is any process that sets an event

### dispute: how a sender addresses a sock — raised 2026-12-02 — status: RESOLVED (by name, never by path)

- claim = a `uri` names the socket: first a name rhachet resolves, then an anchored path
  (`@tree/.socks/…`), then `tree=@this`, then one path form, relative to the gitroot or absolute
- counter = a name lookup is magic; an anchor or a sigil is a second grammar; an absolute path
  differs per box and cannot sit in committed config; and a path in the contract freezes a layout
- resolution = the path is no contract. a sender names the source, and whom the event is for:
  `--into-sock <source>`, `--for-tree <dir>`, `--for-clone @:<clone>`. rhachet knows no tree
  convention and keeps no registry; `--for-tree` is a dir the sender brings. `rhx roles triggs socks get`
  prints each sock's path, for a raw client

### dispute: a `sock://` address — raised 2026-12-29 — status: RESOLVED (the source alone, in the short form)

- claim = `rhx get sock://github.events` reads better than `rhx roles triggs socks event get --from-sock github.events`
- counter = a uri was dropped once: it carried the tree and the clone, which needed an anchor or a path
- resolution = the uri has the source's name and naught else, so neither returns; whom an event is for stays in
  `--for-tree` and `--for-clone`. `rhx get` and `rhx set` are reserved for it

### dispute: `--to` and `--into` — raised 2026-12-02 — status: RESOLVED (`--into-sock`, `--for-tree`, `--for-clone`)

- claim = `--into <sock> --to @:<clone>`
- counter = `--to` and `--into` both answer "where to"; they conflate
- resolution = `--into-sock` names the sock; `--for-tree` and `--for-clone` name whom the event is for. every
  flag is a preposition plus a noun

### dispute: `rhx sock send`, `rhx roles socks set`, or `rhx roles triggs socks event set` — raised 2026-12-02 — status: RESOLVED (`rhx roles triggs socks event set|get`, 2026-12-29)

- claim = `rhx sock send`, then `rhx roles socks set`, as a peer of `rhx roles`
- counter = `send` is no sanctioned verb; `socks set` reads as "install a sock", which only
  `rhx init` does. what is written is an event, so the event is the noun
- resolution = `rhx roles triggs socks get` lists the socks of a tree; `rhx roles triggs socks event set` sets one event;
  `rhx roles triggs socks event get` reads the ledger. `set` is idempotent, so `exid` is required. the path nests as the
  domain does (`define.the-cli-nests-as-the-domain-does.md`); what an invoker types is `rhx get|set sock://<source>`

### dispute: a socket in the role's own dir — raised 2026-12-02 — status: RESOLVED (`.socks/`, by source)

- claim = a socket beside the role's skills shows its owner
- counter = a linked role's files are symlinks into an installed package: a socket there dies on the
  next install, and makes a second writer under `.agent/repo=*/role=*/`
- resolution = `.agent/.socks/<source>.sock`, one per stream per tree, clones too,
  in a dir only rhachet writes

### dispute: hash a long path into a short dir — raised 2026-12-02 — status: RESOLVED (bind via the dir)

- claim = a unix socket path is limited near 104 bytes, so place it at a hashed short path
- counter = a hashed path is magic: the file is not where `rhx roles triggs socks get` says
- resolution = rhachet binds and connects through the socket's dir with a short relative name

### dispute: one socket shared by several roles — raised 2026-12-02 — status: RESOLVED (shared, 2026-12-29)

- claim = several roles want `github.events`; share one socket
- counter = each role reads its own event shape, keeps its own budget and quarantine; a shared
  socket would make rhachet route events
- resolution = a stream belongs to no role, so there is one socket per source and tree. each trigg keeps its own
  budget, and its skill is struck and quarantined on its own; a filter picks which triggs run. a role's trigg that
  reads a shape another does not is a filter, not a socket

### dispute: clones alone — raised 2026-12-02 — status: RESOLVED (tree and clone)

- claim = every event is for some clone; the tree's is surplus
- counter = an event may arrive with no clone live; a publisher (github) knows no clone; a feeder
  that deletes on `kept` needs an endpoint that outlives a clone
- resolution = an event is for a recipient: the tree, which is everyone, or one clone. a tree's skill may set an
  event for a clone

### dispute: `at: tree | clone` in the declaration — raised 2026-12-02 — status: RESOLVED (no scope key)

- claim = the declaration says for whom a sock registers
- counter = a trigg registers wherever an actor that carries the role lives; a scope key duplicates that
- resolution = no `at:`. the repo actor's roles register for the tree; each clone's actor's roles
  register for that clone. the skill reads `RHACHET_SOCK_FOR` to know whom it serves

### dispute: a supervisor that binds the socket — raised 2026-12-02 — status: RESOLVED (an os socket unit)

- claim = one rhachet supervisor per tree binds every socket
- counter = a long-lived process to crash, restart, and measure; and a socket would vanish
  whenever no clone kept the supervisor up
- resolution = an os socket unit (systemd `--user`), written by `rhx init`, binds
  the socket from install to removal; each event wakes one short `rhx` process

### dispute: a grove sock (one per box) — raised 2026-12-02 — status: OPEN (no owner)

- claim = a feed shared by every repo on the box wants one socket
- counter = no actor is box-wide, and two repos may pin two versions of one role
- resolution = none yet; a feeder fans out to each tree's socket

### dispute: a copy of a sock, for a tree and for a clone — raised 2026-12-29 — status: RESOLVED (gone)

- claim = a sock has a copy per place an actor lives: the tree's, bound by an os unit, and each clone's, bound by that
  clone's own process while it lives
- counter = the os binds one socket for all, so no clone listens and no copy is left to name. an event says whom it is
  for, and the word for that is the recipient
- resolution = gone. a sock has one socket and one ledger per stream per tree; the word `copy` names no part of it

### dispute: a sock with `every:` — raised 2026-11-30 — status: RESOLVED (two mechs)

- see `term=mech.trigg.cron._.choice.reason.md`

### dispute: may a sock's skill be a keeper — raised 2026-11-30 — status: RESOLVED (it may)

- claim = a sock has no reason for a keeper; forbid it
- counter = a skill may need a warm process; a forbid removes a legitimate case
- resolution = a keeper is a skill, so a sock's `invoke` may name one, as any skill invocation may call one

## .evidence

the vision of `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`: the sock constraints
(`behavior/domain=roles.mech.triggs.socks/`); fulcrums F41, F42, F43, F44, F47, F48, F89, F90 (F35, F37, F38, F40, F45, F46
superseded); `howto.feed-a-sock._.md` and its examples.
