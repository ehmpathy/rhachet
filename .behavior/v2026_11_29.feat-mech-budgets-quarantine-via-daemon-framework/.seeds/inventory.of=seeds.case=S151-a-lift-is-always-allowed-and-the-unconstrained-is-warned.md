# S151 — a lift is always allowed, and what can't be constrained is warned about

## .said

2026-12-29, on the review's decisions D2 and D3 (`appendix/review.incoherences-and-omissions.md`).

on whether a quarantine may always be lifted, even while a guard hook is quarantined:

> yes, allow it

on a box where rhachet can set no limits (ci, a container, an ssh login):

> yeah, if we cant constrain it, just warn about it

## .settled

- `rhx roles mech quarantine get` and `del` pass a quarantined guard, always, so no clone is stuck
- where rhachet can set no limits, the skill runs, is recorded as unwatched, and a warn names the fix. it reverses the
  refusal of a seat outside the delegated tree, and of a host with no cgroup v2
- the same law covers a container that lands outside a keep's slice: named, never refused

## .landed

owed, with the docs pass that follows the review's last decisions (D1, D4).
