# g007 — the sock declaration, the event line, and the set are stable

## .promise

- a sock entry is declared in its role's build by a `source`, a `filter` (or `null`), and an `invoke`, with an optional
  `budget`; the role's `mech.yml` lists it under `triggs.sock` with the same keys, and
  no others (`[i024]`)
- its `source` is `rhx get sock://<source> --output echo [--limit <n>]`, whole: what that command prints is what
  the skill reads, byte for byte. a `source` with no `--output echo`, or with any other flag, is refused where
  authored. rhachet takes the sock's name from it, and never runs it
- with `--limit <n>`, one run takes up to n of the events its copy still owes, oldest first, one per line. with
  none, it takes one. a run never waits for more to arrive. where a run of many is cancelled, each of its events
  is retried alone
- `filter.what` is a regex, matched whole over an event's `kind`: `review` matches only `review`, and
  `review|check` matches both. an entry with `filter: null` runs for every event of its
  sock; one with the key left out is refused where authored, both choices named
- an event line is one json object: an `exid` and a `body`, both required, and a `kind`, required where an
  entry on its sock has a filter; the `body` is opaque (`[i017]`)
- the reply is one line: `{ "kept": "<exid>" }`, `{ "repeat": "<exid>" }`, `{ "filtered": "<exid>" }` where no
  entry's filter matched, or `{ "refused": "<reason>" }`. a skill skipped for its quarantine is named beside
  `kept`
- `rhx get sock://<source>` and `rhx set sock://<source>` are short for `rhx roles socks event get --from-sock
  <source>` and `rhx roles socks event set --into-sock <source>`, flag for flag
- `rhx set sock://<source> [--for-tree <dir>] [--for-clone @:<clone>] --what @stdin` reads one event line and prints the
  reply. `<source>` is the sock's specific name, as `github.events`. exit 0 on `kept`, `repeat`, and `filtered`; exit 2
  on a refusal the sender must fix (no such copy, every matched skill quarantined, malformed, no `kind`, over cap, over
  rate); exit 1 on a malfunction
- `rhx get sock://<source> [--for-tree] [--for-clone] [--exid <exid>] [--kind <regex>] [--limit <n>] [--output
  tree|json|echo]` reads the latest events, or one by its `exid`:
  - `tree`, the default, and `json`: each event's `{ exid, skill, status, keptAt, runs }` per entry that kept it,
    status `kept | ran | failed | quarantined`, newest first. an `exid` never kept, or dropped from the event
    ledger, reads `absent`, exit 0 (`[i019]`)
  - `echo`: the event line itself, once each, oldest first, as a skill reads it on stdin; an `exid` not in the
    ledger prints naught, exit 2, the `exid` named on stderr
- each entry has one live run at a time per copy, oldest events first (`[i011]`)
- the skill reads the event line, or lines, on stdin, and learns which copy it serves from `RHX_SOCK_FOR`
  (`tree`, or the clone's address)

## .exclusions

- how large an event ledger may grow, how long it keeps a done event, and how many events a minute a copy
  takes: rhachet's own values, the same for every sock (`'MiB 10'`, `'P30D'`, `'EVENT/min 120'` today)
- the socket's path, and the layout of the event ledger on disk; a sender addresses a sock by its
  flags
- the delay between retries, and the order across two entries or two copies
- what a publisher upstream does: its buffer, its watermark, its auth

## .proof

`case=15` as acceptance tests: a set into a copy that does not exist is refused, exit 2, with the
copies named; a set into a live copy reads `kept`, and its skill gets the line on stdin; a repeat
`exid` reads `repeat`, exit 0, and runs naught; two entries on one sock each run for the events their own
filter matches; an event no filter matches reads `filtered`, exit 0; `get` reads each status; `get --output
echo` prints the very bytes the skill read; a `source` with no `--output echo` is refused; an event with no
`exid` is refused
