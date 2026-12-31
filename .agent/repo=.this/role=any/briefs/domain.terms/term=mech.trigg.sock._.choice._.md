# domain.term: sock

term.chosen   = sock
term.kind     = noun
term.boundary = mech.trigg
term.status   = DECLARED
term.synonyms.forbidden:
- inbox
- mailbox
- listener
- subscriber
- webhook (a service's delivery; a publisher may relay it into a sock)
- queue (a buffer a publisher may own; never the sock)

## .what

**a stream of events, at one local socket per tree; a role's entry on it invokes a skill for each event set into it,
or only for the kinds its `filter` matches.** a sock belongs to no role: `sock://github.events` is the same for every
role. the role's build declares an entry by its `source`, its `filter` (`null` for every event), and its `invoke`; the
role's generated `mech.yml` lists it. each event a sock takes is checked, recorded once in the sock's ledger with a
status per entry, and handed to one invocation of each matched entry's skill on stdin. any role's entries may read one sock.

a sock has one socket and one ledger per tree, clones too: the os binds the socket from install to removal, and no clone
listens. an entry registers for the tree, which is everyone, where the repo actor carries its role; or for one clone,
where that clone's actor carries it. an event is for **the tree**, which is everyone, or for **one clone** (its
recipient). a sender says which, and a role never does.

a sender addresses a sock by its name, never by path:
`rhx set sock://<source> [--for-tree <dir>] [--for-clone @:<clone>] --what @stdin`.
`rhx get sock://<source>` reads its ledger.

what sets events into a sock is downstream's: a keeper's kept process, a cron, a hook, a peer clone, or any process
on the box. rhachet never dials an upstream.

⚠️ not `term=socket` (a clone's dispatch channel for `clone say`). a sock is the stream; its socket is
the file the os binds for it. say "two entries on one sock", never "two socks on one source".

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/` (the vision; the sock
  constraints `constraints/inventory.of=*.subdomain=roles.mech.triggs.socks.*`)
- `term=mech.trigg.sock.ledger._.choice._.md` — the record a sock keeps
- `term=mech.trigg.sock.recipient._.choice._.md` — whom an event is for
- `term=mech.trigg.source._.choice._.md` — what it reads

## .reason

- `term=mech.trigg.sock._.choice.reason.md`
