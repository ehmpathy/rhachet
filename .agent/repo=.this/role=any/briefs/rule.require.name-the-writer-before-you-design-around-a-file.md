# rule.require.name-the-writer-before-you-design-around-a-file

> **before a design says how an artifact changes, name every party that writes it today — from the code.**

## .why

an artifact's writers are a fact the code already states: the operations that write it, the lock they
hold, the dir that owns it. a design that skips the read fills the gap by analogy, and an analogy brings
writers that do not exist.

measured 2026-10-19, `beav/fix-native-roles-not-ambient`: the repo actor's `actor.json` became tracked, and
the vision modeled it as a `package.json` — a manifest a human edits. its only writers were rhachet code
behind a write mutex, in a rhachet-owned dir. the invented human writer seeded a fulcrum, a demo, and a
goal the wish never asked for, all retracted once the wisher named the invariant
(`define.invariant.repo-actor-record-is-written-only-by-init`).

## .the test

> **who writes this file today, and what would let anyone else?**

read the write sites. a mutex, an exact-content converge, or a self-owned dir means a tool's file: model it
as a lockfile, never as a manifest.

| when… | then… |
|---|---|
| an artifact changes from ignored to tracked | 🔴 its writers do not change. a tracked file is not a hand-edited file |
| you reach for "like a `package.json`" | name the writers first; the analogy decides them for you |
| a design adds a path where a human edits a file | find that path in the code, or name it as new scope |
| a review attacks each fulcrum's branches | also attack the premise they share |

blocker: a design that assigns a writer to an artifact with no write site in the code to cite.
