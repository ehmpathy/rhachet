# domain.term.choice.reason: ledger

## .etymology

a ledger is a book of record: each record an account a reader looks up, by its name, to learn where it
stands. that is how the sock's record is read: `rhx get sock://<source> --exid <exid>` asks where one event
stands; the dedupe asks whether an `exid` is already entered.

## .disputes

### dispute: `log` — raised 2026-12-02 — status: RESOLVED (ledger)

- claim = an append of every event is a log
- counter = a log is read as a stream to scan, and its records are not looked up one by one; `log` is
  also spent on stdout and log files
- resolution = `ledger`

### dispute: `journal` — raised 2026-12-02 — status: RESOLVED (ledger)

- claim = the record is written before `kept` returns, as a write-ahead journal is
- counter = a journal names a crash-replay mechanism, an internal trait; an invoker reads the record
  for status and history, which a ledger names
- resolution = `ledger`; that it is durable before `kept` is an invariant of it, not its name

### dispute: one word for the sock's ledger and the mech ledger — raised 2026-12-03 — status: RESOLVED (both, qualified)

- claim = the route's `ledger` subdomain already names the record of every invocation, a refused one too, of
  every mech; a second ledger, per sock, overloads the word
- counter = both are books of record of one domain; the sock's ledger may be the event slice of the
  mech ledger, keyed per sock, rather than a second concept
- resolution = two concepts, one word, each with its boundary: the **event ledger** here, the **mech ledger** at
  `term=mech.budget.ledger`. an event with three tries is one record here and three there

## .evidence

the sock catalog's `.the ledger`; `rhx roles triggs socks event set|get`; the route's `subdomain=ledger`
(`define-mech-ledger`).
