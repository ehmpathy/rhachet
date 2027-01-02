# requirement: a sock's source is the command that gets its events

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- a sock entry declares `source: 'rhx get sock://<source> --output echo'`, and that command prints the very bytes its skill
  reads on stdin
- `rhx get sock://<source>` and `rhx set sock://<source>` read and set events, short for the longer
  `rhx roles triggs socks event get` and `set`
- one event is named by its `exid`, on the wire and as `--exid`, never `id`

## .clamp

owed.

## .proof

owed. acceptance tests: an event set, then printed by the source's own command, equals what the skill read; each
short form prints what its long form does; `--exid` finds one event.

## .source

the wish of `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, 2026-12-29 (seeds S114, S115,
S117; fulcrums F94, F95).
