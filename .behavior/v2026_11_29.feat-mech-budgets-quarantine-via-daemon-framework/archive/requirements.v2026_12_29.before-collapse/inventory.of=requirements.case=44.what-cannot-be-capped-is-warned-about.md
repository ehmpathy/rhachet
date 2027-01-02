# requirement: what cannot be capped is warned about, and a lift is always allowed

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- on a box with no delegated cgroup (ci, a container, an ssh login), a run goes on without limits. its record says
  `unwatched`, one stderr line names the cause and the fix, and the stop names it once per turn. its hooks run as ever.
  a marker still refuses: a quarantine needs no cgroup
- the same is true key by key: a disk key on a kernel too old for it, or `io` with no delegation. the skill runs, its
  other caps bind, its record names the key that is not kept, and the stop names it once per turn
- a run is never refused, and an entry never skipped, for a limit that cannot be set. no message asks for root
- `rhx roles mech quarantine get` and `del` pass a quarantined guard, always, so a clone can lift what stops it

## .clamp

owed.

## .proof

owed. acceptance tests: on a box with no delegated cgroup, a skill runs, its record says `unwatched`, and stderr names
the fix; a skill with one key the box cannot keep runs under its other keys, and its record names that key; a quarantine
marker refuses its skill there; with a quarantined guard on every tool call, `get` and `del` pass,
and the next tool call is allowed.

## .source

the wisher, 2026-12-29 (seed S151), in `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.
