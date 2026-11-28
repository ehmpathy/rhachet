# F8 — the hot path stays bash; one ts parser compiles its input

## .the fork
- (a) port nheuron's bash whole: an awk `mech.yml` parser read by index (28 tab columns), a bash render
  (`init.hooks.settings.sh`) behind a `spawnSync`, ~1000 lines of awk verbs, a `.mjs` measure
- (b) port it all to ts, the dispatcher included
- (c) split by temperature: the per-call path (dispatcher, ledger append, strike) stays bash; `mech.yml` is
  parsed and validated once, in ts, into a `MechLine` domain object at `init --hooks`, which writes the compiled
  per-hook record the dispatcher reads; the render and the `roles mech` verbs become ts

## .taken
(c). the dispatcher runs on every tool call: nheuron sized it in µs per parsed line, and a node start per call
would cost more than the whole cut saves (live read today: 440-760 ms cpu per call across 68-128 forks,
`rhx hooks.dispatch.cost`). the cold paths run once per init or once per human read; there, a ts parser with a
domain object and named refusals passes the mechanic rules where the awk does not (positional columns, no
failfast, `else` ladders). one parser, as the wish asks, and the dispatcher reads its compiled output, never yaml.

## .behavior change
one, named. in the patch the dispatcher loads `mech.yml` through a line cache (`lines.v3`) that is valid only while
newer than the `mech.yml`, so a `mech.yml` edit applies on the next call with no init. under (c) the compile runs
at `init --hooks`, so an edit applies at the next init. to keep the seat safe in the gap: the dispatcher compares
the `mech.yml` mtime to its compiled record; a newer `mech.yml` makes it run that role's hooks at the stock price
(no prefilter, no line, no strike) and name the staleness once on stderr with the cure `rhx init --hooks`. a stale
record never skips a hook. every parser refusal and every verb output the nheuron suites pin is still carried as
a test.

## .rework
dirty if wrong: callers and suites build on the compiled record shape. hence flagged, and the record stays the
nheuron `lines` field order so (a) remains reachable.

## .confidence
75%.

## .verdict
open
