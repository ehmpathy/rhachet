# proposal: the constraint inventories, collapsed and treed

> a proposal only. no inventory file is changed. it answers two questions: are the constraints
> collapsed as far as they go, and can each `roles.mech.<sub>` subdomain read as a tree?
>
> superseded by the 2026-12-10 consolidation (39 → 20). every id below is a pre-consolidation id;
> `archive/constraints.v2026_12_10.before-consolidation/index.of=old-to-new.md` gives each its new
> home.

## .verdict

no, they are not collapsed. 13 invariants restate a peer from a second angle, or split one rule by a
kind that does not change it. one guarantee and one assumption do the same. after the merges:

| inventory | before | after | retired |
|---|---|---|---|
| invariant | 41 | 28 | 13 |
| guarantee | 7 | 6 | 1 |
| assumption | 11 | 10 | 1 |
| **total** | **59** | **44** | **15** |

yes, each subdomain can be a tree: one root law per subdomain, and its facets one subdomain deeper.

## .1 the merges

each merge keeps one survivor id. a retired id moves to `.archive/` with one line, `merged into
<id>`, so an old citation still resolves.

| # | merged statement | survivor | retires | why one rule |
|---|---|---|---|---|
| M1 | the live runs of a mech never pass its `proc.width`. a cron and each sock copy pin `proc.width` at `'TASK 1'`: a tick waits on its last run, and a copy takes events one at a time, oldest first | i010 | i016, i038 | one cap; crons and socks are the case `proc.width: 'TASK 1'`. the kind changes only the response at the cap (see C1) |
| M2 | a trigger exists exactly where and while its role is carried. `rhx init` installs its unit for each tree whose actor carries the role and reaps it when the role leaves; a clone's copy binds while its clone lives; a set into an absent copy is refused | i044 | i027, i031 | where a copy exists and when its socket exists are one lifecycle, seen from place and from time |
| M3 | a copy is addressed by repo, role, slug, and tree or clone; one address, one socket, one consumer. the path derives from the address and is no contract | i033 | i030 | the path is the address on disk |
| M4 | a copy's event ledger is the one record of its events. a kept event is in it before the sender reads `kept`; an id in it is a `repeat`; it drops only events whose run is done, so its reach is the dedupe's reach | i032 | i039, i040 | three facets of one file: the write order, the read, the drop |
| M5 | an event that cannot run moves to the event quarantine: after three failed tries, or when its clone is gone. the clone is told | i037 | i035 | one destination, two causes. i035's cause stays proposed (F42) |
| M6 | a quarantine's reach is the mech's copy. the tree's copy is quarantined across every worktree of the git common dir; a clone's copy, per clone | i006 | i034 | one scope rule; the clone copy is its boundary case |
| M7 | a breach of a run's own budget cancels the run while it runs, with every process it spawned, and takes one strike | i001 | i002 | the cancel and its strike are one event; i002 restates its tail |
| M8 | every run fits, per key, the lowest `mech.per` above it, and every `mech.all` above it | i013 | i014 | the per and the all are two layers of one fit |
| M9 | a `mech.yml` that cannot be read one way is refused where authored: one unit per key, a part never above its whole, a run-total key only per run, a mod only on a declared slug | i015 | i023, i041 | four checks of one trait, each refused at one moment |
| M10 | a trigger's build declaration and its invoke are stable: a cron's `slug`, `every`, `skill`, `args`; a sock's `slug`, `skill`, `ledger.size`, `rate`, its event line, and `rhx socks event set\|get` | g007 | g006 | one surface, the trigger; the fields differ by kind, the promise does not |
| M11 | every run lands under the user's `user@<uid>.service`: a seat started by tmux or a desktop, and a unit run by the user manager, kept up by linger | a002 | a011 | one claim; the seat and the unit are its two paths in, each with its own break |

## .2 the tree

### .convention: depth by subdomain coordinate

```
constraints/1.vision.inventory.of=invariant.subdomain=roles.mech.socks.case=i029-….md          # root law
constraints/1.vision.inventory.of=invariant.subdomain=roles.mech.socks.ledger.case=i032-….md   # child
constraints/1.vision.inventory.of=invariant.subdomain=roles.mech.socks._.md                    # cluster summary
```

a child sits one subdomain segment below its parent. the ids never change.

rejected: a parent id such as `i032.1`. against the librarian rules:

| rule | subdomain depth | parent id |
|---|---|---|
| `rule.forbid.itemization-without-coordinates` | each segment stays `$key=$value` | `.1` is an ordinal; an ordinal is not an id |
| order belongs in the summary | the summary orders the children | the filename carries order |
| a move | a re-parent renames one segment; the id survives | a re-parent changes the id, and every citation breaks |
| glob | `subdomain=roles.mech.socks*` returns the subtree | needs a pattern on the id |
| `rule.require.summary-at-the-cluster-root` | `subdomain=roles.mech.socks._.md` is computable from the subdomain | no natural root path |

`._.md` per cluster: only where a subdomain has 2+ entries in one inventory (the rule fires on the
split). the invariant inventory gets 6 cluster roots (`roles.mech`, `budget`, `keeps`, `watch`,
`quarantine`, `socks`). guarantees and assumptions stay flat: at most four per subdomain, no depth.
the top `inventory.of=invariant._.md` becomes an index of clusters, never of entries.

the root law stays an entry with its own id, not prose in `._.md`: a test cites the law by id
(`[i043]`), and a cell owes a file.

### .the proposed tree — invariants (28)

| subdomain | node | statement | absorbs |
|---|---|---|---|
| `roles.mech` | **i043** root | naught outlives a run but what the build declares: no rhachet process lives between runs; a role keeps only its declared keeps and the os units of its declared triggers | — |
| `roles.mech.triggers` | **i044** | M2 | i027, i031 |
| `roles.mech.keeps` | **i005** root | a process outlives its run only as a declared keep | — |
| `roles.mech.keeps` | i021 | a keep never passes its live copies, counted across its launchers | — |
| `roles.mech.keeps` | i022 | a quarantined keep's leftovers are killed at each launcher's exit, the launcher told and unstruck | its "a keep pays its own breach" half is i025; trim (C6) |
| `roles.mech.scheduler` | **i017** | a scheduler call inside a run is refused unless declared | — |
| `roles.mech.budget` | **i013** root | M8 | i014 |
| `roles.mech.budget` | i025 | a run's cost is charged to the mech that ran, `<kind>.<slug>`, for its own node only | — |
| `roles.mech.budget.layer` | **i015** | M9 | i023, i041 |
| `roles.mech.budget.layer` | i042 | a role's `mech.yml` lists exactly what its build declares | — |
| `roles.mech.budget.key.proc` | **i010** | M1 | i016, i038 |
| `roles.mech.watch` | **i001** root | M7 | i002 |
| `roles.mech.watch` | i004 | load never changes a verdict | — |
| `roles.mech.watch` | i009 | the watcher's own cost is measured | — |
| `roles.mech.watch` | i011 | a safety hook fails closed | — |
| `roles.mech.watch` | i024 | `pute.cores` caps and never strikes | moves in from `budget.key.pute` |
| `roles.mech.quarantine` | **i003** root | the strike that reaches `breach.runs` within `breach.window` sets the quarantine | moves in from `strike` |
| `roles.mech.quarantine` | i006 | M6 | i034 |
| `roles.mech.quarantine` | i007 | a seat is told at boot and at stop | — |
| `roles.mech.quarantine` | i008 | a del clears only by a trial that stays under | — |
| `roles.mech.quarantine` | i020 | a mod raises a budget, never dels a quarantine | — |
| `roles.mech.ledger` | **i012** | one ledger record per run and per refusal | — |
| `roles.mech.socks` | **i029** root | a copy checks each event before its run, and hands it to one run only on stdin | — |
| `roles.mech.socks` | i028 | a copy binds a unix socket of mode 0600, and no port | — |
| `roles.mech.socks` | i033 | M3 | i030 |
| `roles.mech.socks` | i036 | rhachet runs naught upstream of a socket | — |
| `roles.mech.socks.ledger` | **i032** | M4 | i039, i040 |
| `roles.mech.socks.quarantine` | **i037** | M5 | i035 |

subdomains that dissolve: `roles.mech.strike` (into `quarantine`), `roles.mech.budget.key.pute`
(into `watch`), `roles.mech.budget.key` (into `budget.layer`), and `roles.mech.crons`, which keeps
no invariant once i016 joins i010. a cron then appears in the tree only through `triggers` and
`budget.key.proc`.

### .the proposed tree — guarantees (6) and assumptions (10)

| inventory | subdomain | entry | absorbs |
|---|---|---|---|
| guarantee | `roles.mech.budget.layer` | g001 | — |
| guarantee | `roles.mech.watch` | g002 | — |
| guarantee | `roles.mech.quarantine` | g003 | — |
| guarantee | `roles.mech.report` | g004 | — |
| guarantee | `roles.mech.ledger` | g005 | — |
| guarantee | `roles.mech.triggers` | g007 | g006 (M10) |
| assumption | `roles.mech.watch` | a001, a002, a003, a006 | a011 into a002 (M11) |
| assumption | `roles.mech.keeps` | a004 | — |
| assumption | `roles.mech.scheduler` | a005 | — |
| assumption | `roles.mech.quarantine` | a007, a008 | — |
| assumption | `roles.mech.socks` | a009 | — |
| assumption | `roles.mech.socks.ledger` | a010 | moves down from `socks` |

## .3 entries that resist a merge

| entry | the near merge | why it resists |
|---|---|---|
| i005 and i017 | both: work that outlives a run | one is a leftover process, killed and struck at exit; one is a call, refused before it acts. the responses and the moments differ; they share the root i043 instead |
| i028 and a009 | the socket mode | one is what rhachet sets, one is what the kernel keeps; two kinds never merge |
| i021 and i010 | both `proc.width` | i021 counts across the launchers of a keep, i010 across the runs of a mech. the counted set differs |
| i004, i009, i011 | the watcher | three separate traits: determinism, own cost, fail closed |
| i007 and i008 | the quarantine's surfaces | one tells, one clears |
| i042 and i015 | the `mech.yml` | i015 refuses a bad file; i042 binds the generated file to the build. two writers, two checks |
| g003 and g004 | exit codes | g003's consumer is any caller of a skill; g004's is a human at `rhx roles mech`. a merge would bind two consumers to one release cadence |
| a001 and a003 | the host | different evidence, strength, and review-by; a merge would blur the strength |

## .contrasts and discords

- **C1 — M1 keeps one cap but three responses.** past `proc.width`, a skill start is refused and
  struck (i010); a cron tick waits on its last run (i016); a sock event queues (i038). if the merge
  is taken, the children of i010 must name each response, or behavior drifts. best guess: take the
  merge, keep the three responses as boundary cases.
- **C2 — "ledger" names two concepts.** the role's run ledger (i012, g005) and a sock copy's event
  ledger (i032, `term=mech.sock.ledger`). the subdomains qualify them (`roles.mech.ledger` vs
  `roles.mech.socks.ledger`), so the tree is legal, but a bare "the ledger" in prose is ambiguous.
  best guess: always write "event ledger" for the sock's.
- **C3 — "key" names two concepts.** i025 keys a mech by `<kind>.<slug>`; a budget key is
  `pute.cpu` and its peers. the merged i025 says "charged to the mech", never "keyed". a reword, no
  behavior change.
- **C4 — `roles.mech.triggers` is a new subdomain.** `term=mech.trigger` is already itemized; the
  subdomain needs a line in `1.vision.domain._.md`, which fork A does not own.
- **C5 — i025 sits beside the budget root, not under it.** no discovered word names "who pays" for a
  deeper segment; a coined one would break `rule.require.domain-discovery-for-term-proposals`. best
  guess: leave it a second entry of `roles.mech.budget`, indexed in its `._.md`.
- **C6 — i022 trim.** its "a keep answers for its own breach" half restates i025; the trim leaves
  only the quarantined-keep behavior. no behavior lost.
