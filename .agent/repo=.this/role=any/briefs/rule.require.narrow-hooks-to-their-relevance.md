# rule.require.narrow-hooks-to-their-relevance

> **a hook does only the work relevant to the one that fired it, and reads only the subject that
> work is about. narrow its scope maximally: per check, per subject.**

a hook fires on every event of its kind — every stop, every tool call, every boot. its cost is paid
that often, by every session, so any read it does that the event does not need is a cost with no
return.

## .the two narrows

| narrow | the question | the stop sweep, as an example |
|---|---|---|
| **per check** | is this check relevant to this repo at all? | the budget verdict runs only where a `.this` boot declares `budget.tokens`; the mod pins only where a mod dir exists |
| **per subject** | which one subject does this event concern? | the drift check reads **@this clone** alone, keyed by its env serial; never every clone of the actor, never the fleet |

⇒ a hook that is armed by several declarations runs only the checks whose declaration is present.
the arm and the stop read **one** relevance op (`getOneStopSweepRelevance`), so the two never
disagree on which checks apply.

## .why

- **a hook's cost multiplies by its fire rate.** a read that costs 50ms once costs 50ms on every
  stop of every session, forever
- **a wide read scales with the repo, a narrow one does not.** a check over every clone grows with
  the fleet; a check over @this clone stays one read at any size
- **a wide hook is how the arm question turns hard.** once each check is narrow, a broad arm costs
  naught where the check is irrelevant, so the arm can be the simple one

🔴 **measured, 2026-09-22.** a framework stop hook swept `**/boot.yml` repo-wide on every stop:
2,223ms mean per stop, against a 388ms control (`rule.forbid.framework-owned-hooks`). the cure was a
narrower read, and that cure is this rule's general form.

## .the test

> **for each read this hook does: would the answer to this event change if that subject changed?**

no → the read is outside the hook's relevance. cut it, or gate it on its own declaration.

| when… | then… |
|---|---|
| a hook loops over every clone, actor, role, or file | 🔴 the strongest cue. which ONE does this event concern? read that one |
| a hook is armed by several declarations | gate each check on its own declaration, never run all because one armed it |
| a hook globs a tree to fingerprint it | is a check in that tree relevant here? if none is declared, skip the glob |
| the event carries an identity (a clone serial, a session id, a tool name) | key the read on it; never enumerate to find it |
| you widen an arm because a narrow arm misses a case | first narrow the checks; a wide arm over narrow checks is cheap |

## .enforcement

- a hook that reads a subject the event that fired it does not concern = **blocker**
- a multi-arm hook that runs a check whose declaration is absent = **blocker**
- a hook that enumerates to find the subject the event already names = **blocker**

## .see also

- `rule.forbid.framework-owned-hooks` — the one framework hook, and the incident behind this rule
- `rule.require.thinnest-import-path` — the same pressure on module load, which every hook pays too
- `rule.require.clone-scoped-artifacts-in-the-clone-dir` — why @this clone's spawn boot and drift sit in its own clone dir, one read away
