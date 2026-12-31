# domain.term: ledger

term.chosen   = ledger
term.kind     = noun
term.boundary = mech.trigg.sock
term.status   = DECLARED
term.synonyms.forbidden:
- log
- journal
- history (allowed in prose for what `get` lists; never a field or a file)
- inbox

## .what

**a sock's record of each event it keeps.** one record per event, once: its `exid`, when it was kept, and for each
trigg that matched it, a status (`kept | served | failed`) and its last invocation. it serves three needs at once:
the dedupe that makes `rhx set sock://<source>` idempotent, the status that
`rhx get sock://<source> --exid <exid>` returns, and the history that `rhx get sock://<source>` lists.

it sits beside its socket, `<source>.ledger/`, one per stream per tree, gitignored, mode 0600. an event owed an invocation serves
reliability and is never dropped; a full ledger of them refuses the next `set`, exit 2. once its invocation
is done it serves observability, and drops oldest first past `'MiB 10'` or `'P30D'` per ledger:
rhachet's own values, the same for every sock.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md`
  (`.the ledger`)

## .reason

- `term=mech.trigg.sock.ledger._.choice.reason.md`
