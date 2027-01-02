# inventory.of=brief — what a reader needs to understand mech budgets

> the briefs that teach the mech system, in the order a newcomer should read them. one entry per
> brief: what it teaches, what it draws from, and its status. the entries sit beside the catalog
> and, once the route closes, beside the constraint inventories they teach.

## .axes

- **subdomain** — the part of `roles.mech` the brief teaches, with that prefix left off: `mech` for the whole,
  `skills` and its keepers, `triggs` and its three kinds, `budget` and its parts (the route's `1.vision.domain._.md`)
- **status** — `written` · `owed.now` (the concept is settled; write it before the blueprint) ·
  `owed.after-execution` (it teaches a cli or a file that must exist first, else it would lie)

## .the course, in order

| # | subdomain | case | teaches | status |
|---|---|---|---|---|
| 1 | `budget` | `case=philosophy-a-budget-ratchets-practice` | why mechs carry budgets | written |
| 2 | `triggs` | `case=philosophy-rhachet-waits-so-role-code-does-not` | why a role never builds its own wait, and rhachet runs no daemon | written |
| 3 | `mech` | `case=catalog-of-mech` | the four kinds, triggs that invoke skills, keepers, the generated `mech.yml`, who wakes each kind, interactions | written |
| 4 | `triggs` | `case=rule-forbid-mech-daemons` | the cue an author meets before a hand-built daemon | written |
| 4a | `triggs` | `case=rule-forbid-mech-pollers` | a mech waits on a time or a stream; subscribe, never poll; the one allowed poll | written |
| 4b | `mech` | `case=define-the-cli-nests-as-the-domain-does` | one tree in the code and on the cli: skills and triggs, each with its parts, and `mech` for what spans both | written |
| 5 | `mech` | `case=domain-terms` | one word per concept, and the synonyms each forbids | `mech`, `skill`, `keeper`, `trigg`, `router`, `cron`, `sock`, `source`, `invoke`, `ledger`, `spread`, `strike`, and the budget keys written; the rest owed.now |
| 6 | `triggs.socks` | `case=howto-feed-a-sock` | how a publisher sets events into a sock, by upstream | written |
| 7 | `triggs` | `case=howto-debounce-a-skill` | two triggs, one skill, one lock | written |
| 8 | `budget.layer` | `case=define-mech-yml-layers` | the role's build, its generated `mech.yml`, and how a consumer's mods compose over it | owed.now |
| 9 | `budget.key` | `case=catalog-of-budget-key` | the eight keys on five axes, and the forbidden cells | owed.now |
| 10 | `budget.watch` | `case=define-a-run-under-watch` | how a run is watched and cancelled | owed.now |
| 11 | `budget.strike` | `case=define-strike-and-quarantine` | the strike, the third strike, the quarantine, and its del | owed.now |
| 12 | `skills.keepers` | `case=define-leftover-kept-orphan` | what happens to a process left at a run's exit, and why a keeper's is no leftover | owed.now |
| 13 | `skills` | `case=rule-forbid-os-schedulers-in-a-run` | why a run may not call an os scheduler, with no exception; only `rhx init` writes units | owed.now |
| 14 | `budget.ledger` | `case=define-mech-ledger` | the record of every run and refusal | owed.now |
| 15 | `mech` | `case=howto-declare-a-mech` | how an author declares a skill's budget, a hook, a cron, a sock, a keeper; prices each from `rhx roles mech cost`; tests; debugs a quarantine (`howto.declare-a-mech.md`) | written |
| 15a | `mech` | `case=howto-recover-when-rhachet-is-at-fault` | a false strike, a corrupt marker, a full event ledger, an unwatched box; each with its command (`howto.recover-when-rhachet-is-at-fault.md`) | written |
| 16 | `budget.report` | `case=howto-read-mech-cost` | how to measure before a budget moves | owed.after-execution |
| 17 | `budget.quarantine` | `case=howto-respond-to-a-quarantine` | what a seat or a human does when a mech is quarantined | owed.after-execution |
| 18 | `mech` | `case=constraint-inventories` | the invariants, assumptions, and guarantees, promoted from the route | owed.after-execution |

each entry's file is `inventory.of=brief.subdomain=<subdomain>.case=<case>.md`. the planned
`define-daemon-framework` brief is retired with the supervisor (F47); its entry sits in the route's
`.archive/`.

## .census

21 entries: 10 written, 1 in part · 7 owed.now · 3 owed.after-execution.

## .boot

the catalog root boots at ref; every other file in `briefs/behavior/domain=roles.mech*/` is listed
under `not:` and found from the catalog or this inventory, so the course adds one roster line.
