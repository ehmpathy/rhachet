# g007 — the sock declaration, the event line, and the set are stable

## .promise

- a sock trigg is declared in its role's build by a `source`, a `filter` (or `null`), and an `invoke`, with an optional
  `budget`; the role's `mech.yml` lists it under `triggs.sock` with the same keys, and
  no others (`[i015]`)
- its `source` is `rhx get sock://<source> --output echo [--limit <n>]`, whole: what that command prints is what
  the skill reads, byte for byte. a `source` with no `--output echo`, or with any other flag, is refused where
  authored. rhachet takes the sock's name from it, and never runs it
- with `--limit <n>`, one invocation takes up to n of the events its recipient still owes, oldest first, one per line. with
  none, it takes one. an invocation never waits for more to arrive. where an invocation of many goes wrong in any way, by a cancel or by its
  own exit, no budget it broke strikes, and its events run again at once, a tenth as many per invocation, till the bad one is alone (F182, F202). where every
  tenth fails, the split stops: each of those events has spent a try, and waits for the next wake (F209). of those at their last, the ten oldest alone are run by themselves and may
  read `failed`; the rest wait with their try unspent (F220). each wake begins with a full batch
- `filter.what` is a regex, matched whole over an event's `kind`: `review` matches only `review`, and
  `review|check` matches both. a trigg with `filter: null` runs for every event of its
  sock; one with the key left out is refused where authored, both choices named
- an event line is one json object: an `exid` and a `body`, both required, and a `kind`, required where an
  trigg on its sock has a filter; the `body` is opaque (`[i017]`). an `occurredAt`, when it happened upstream, may be there, as an iso stamp with its zone; one that is no such stamp is refused, exit 2 (F348)
- the reply is one line: `{ "kept": "<exid>" }`, `{ "repeat": "<exid>" }`, `{ "filtered": "<exid>" }` where no
  trigg's filter matched, or `{ "refused": "<reason>" }`. a skill skipped for its quarantine is named beside
  `kept`
- `rhx get sock://<source>`, `rhx set sock://<source>`, and `rhx del sock://<source>` are short for `rhx roles triggs socks event get
  --from-sock <source>`, `… event set --into-sock <source>`, and `… event del --from-sock <source>`, flag for flag
- `rhx set sock://<source> --exid <exid> --again [--for-clone @:<clone>]` serves an event that failed once more, its
  tries at 0. `rhx del sock://<source> --exid <exid> [--for-clone @:<clone>]` drops one, so no one is told of it again; its `exid` still reads
  `repeat`. with `--status failed` in place of `--exid <exid>`, either takes every one that failed (F182). each exits 2 where there is no such event, `del` also where an invocation of it is still owed, and `--again` also where its clone is gone, or where the trigg that owed it is and no other that is installed fits it now: else each that does gets it (F171, F211, F272)
- `rhx set sock://<source> [--for-tree <dir>] [--for-clone @:<clone>] --what @stdin` reads one event line and prints the
  reply. `<source>` is the sock's specific name, as `github.events`. with no `--for-clone`, the event is for the tree: each
  matched trigg of the tree runs once, never once per live clone. with `--for-clone`, it is for that clone alone.
  `--for-tree` picks the worktree, and naught else. exit 0 on `kept`, `repeat`, and `filtered`; exit 2 on a refusal the
  sender must fix (a clone not live, or with no trigg on the stream, the clones that could take it named; every matched
  skill quarantined, malformed, no `kind`, over limit, over rate); exit 1 on a malfunction, or where no one takes it within 10 seconds: the event is not known to be kept, and is
  safe to send again
- `kept` means that rhachet has the event from there: each trigg it fits runs for it, or someone is told. where a trigg on that sock can't be read for now, or isn't in this checkout, `kept` is
  said for it too, and whether it fits is judged once it is back. one that then fits no trigg is let go, as one that is `filtered`, and its `exid` reads `absent` (F266). so too one that waits as its trigg's filter is edited, and that the new one doesn't want (F318)
- an `exid` is one per recipient, so one text may go to two clones under one `exid`; the rate and the one invocation at a time count
  per recipient
- `rhx roles triggs socks get` lists each sock, its socket, and who is registered on it. `rhx init` and `rhx enroll` write
  the os unit of each stream that an actor of the tree reads; a unit that cannot be written, or a box with no user manager,
  skips the sock and names it, exit 0
- `rhx get sock://<source> [--for-tree] [--for-clone] [--exid <exid>] [--kind <regex>] [--limit <n>] [--output
  tree|json|echo]` reads the latest events, or one by its `exid`:
  - `json`: under `events`, one flat `{ exid, skill, status, occurredAt, observedAt, tries, invocation }` per event and trigg that kept it,
    status `kept | served | failed`, with `cause` beside `failed`, newest first. `tree`, the default, tells a person the same in short, with an age
    in place of the stamps. an `exid` never kept, or dropped from the event
    ledger, reads `absent`, exit 0 (`[i018]`)
  - `echo`: the event line itself, once each, oldest first, as a skill reads it on stdin; an `exid` not in the
    ledger prints naught, exit 2, the `exid` named on stderr
- each trigg has one live invocation at a time per recipient, oldest events first (`[i005]`)
- the skill reads the event line, or lines, on stdin, and learns whom it serves from `RHACHET_SOCK_FOR`
  (`tree`, or the clone's address)

## .exclusions

- how large an event ledger may grow, how long it keeps a done event, how many events a minute a recipient
  takes, and how large one event may be: rhachet's own values, the same for every sock (`'MiB 10'`, `'P30D'`,
  `'EVENT/min 120'`, `'KiB 256'` today)
- the socket's path, and the layout of the event ledger on disk; a sender addresses a sock by its
  flags
- the delay between retries, and the order across two triggs or two recipients
- what a publisher upstream does: its buffer, its watermark, its auth

## .proof

`case=15` as acceptance tests: a set for a clone that is not live is refused, exit 2, with the
clones that could take it named; a set for a live clone reads `kept`, and its skill gets the line on stdin; a repeat
`exid` reads `repeat`, exit 0, and runs naught, save an event that was kept and never begun; two triggs on one sock each serve the events their own
filter matches; an event no filter matches reads `filtered`, exit 0; `get` reads each status; `get --output
echo` prints the very bytes the skill read; a `source` with no `--output echo` is refused; an event with no
`exid` is refused
