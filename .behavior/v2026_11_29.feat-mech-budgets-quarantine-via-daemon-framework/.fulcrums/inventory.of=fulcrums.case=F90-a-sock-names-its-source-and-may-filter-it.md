# F90 — a sock names its source, and may filter it

- **fork**: what a sock's name is. (a) one `slug`, both the entry's name and the address a sender
  writes to, so one socket serves one sock; (b) a `source`, the address, apart from the `slug`, so
  several socks of a role may read one source, each with its own `filter`
- **taken**: (b), ruled by the wisher (S109). a `source` is to a sock what its event is to a hook, and
  a `filter` picks events as a hook's picks tool calls
- **what it is not**: a dial to an upstream. `source: github.events` names a local socket. a publisher
  sets events into it: a keep, a cron, a clone, the phone (F41 stands)
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | what a filter reads | the event line's `kind`, a label its sender sets: `{ id, kind, body }`. `filter.what` is a regex over it, matched whole, as a hook's is over a tool's name: `review` matches only `review`; `review\|check` matches both | rhachet still never reads a `body` (`[i017]`) |
  | an event with no `kind`, where a sock of its source filters | refused, exit 2, the filter named | else it would match no filter in silence |
  | an event no filter matches | `{ "filtered": "<id>" }`, exit 0; no record, no run | the sender is told; it is no fault |
  | two entries match one event | the stream's ledger keeps it once, with a status, a run, and retries per entry | one that fails never blocks the other |
  | one of their skills is quarantined | it is skipped, as a quarantined hook is, and named in the reply; the rest keep the event. all quarantined: refused, exit 2 (F73) | the same reason |
  | the stream cannot keep it (over rate, ledger full) | the set is refused, exit 2; no skill is struck (F110) | `set` is idempotent, so a retry heals |
  | the flag | `--into-sock <source>`, unchanged | the socket is the source's; the wisher named the flag |

- **scope, amended 2026-12-29 (S141)**: a stream belongs to no role. every role in a tree that registers a skill on
  `github.events` shares its one socket, and the publisher sets each event once (F110). an event is for the tree, or for
  one clone by `--for-clone`, and each matched entry of its recipient runs (F121)
- **rework**: clean — no sock exists yet
- **confidence**: 95% for `source` and `filter`; 75% for the table
- **where**: `[i017]`, `[i019]`, `g007`; the sock catalog; `howto.feed-a-sock`; `case=14`, `case=15`
- **supersedes**: the "rhachet never filters or fans out" half of F41, within one tree
- **verdict**: ruled 2026-12-28 (S109); the table best-guessed
