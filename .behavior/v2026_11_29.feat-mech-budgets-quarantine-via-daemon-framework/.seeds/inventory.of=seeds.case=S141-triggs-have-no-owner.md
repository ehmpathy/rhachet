# S141 — triggs have no owner

## .said

2026-12-29, on whether a cron or a sock is named after a role:

> triggs invoke skills. but the triggs themselves are agnostic of their owner. right? they are just registered to trigger skills by the role

then, on the proposal in full:

> yeah, exactly. thats the whole reason why its a trigg vs skill. triggs are different kinds of triggers of skills.

on what a quarantine covers:

> only the skill + that trigger

## .settled

- a schedule, a stream, and a brain event belong to no role. a role registers its skills to run on them
- a mech's address is its skill's: `skill://repo=x/role=y/skill=z`. `mech://` and dotted names are gone
- a stream is shared: any role may register skills on `sock://github.events`, and one publisher feeds them all
- a quarantine covers one skill on one trigger. a `del` of the skill lifts them all, so no one names the trigger

## .landed

| where | what |
|---|---|
| F109 | ruled |
| F110 | what follows from it: `slug` gone, strikes per skill and trigger, a flood unstruck |
| the vision, constraints, catalogs, terms, requirements, and demos | applied |
