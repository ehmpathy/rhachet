# define.exchange-cursor-boundary-is-brain-scope-is-clone

> **an exchange cursor's term boundary is `brain`; its scope is the clone. the boundary names what
> it reads, the scope names who owns it, and the two never trade places.**

| term | boundary — "of what?" | scope — "who owns, where it lives" |
|---|---|---|
| `brain.exchange` | the brain: series → episode → exchange | the brain cli writes it, in its transcript |
| `brain.exchange.cursor` | a brain's exchange: what it reads | one per `(clone, into)`, under `clones/serial=<s>/` |
| `brain.exchange.cursor.position` · `.threshold` · `.dormant` | the cursor | the cursor's clone |
| `clone.watch` | the clone: a process | the clone process; lives and dies with it |

## .why the exchange is brain-level

- the brain cli authors it; rhachet reads it and copies naught (`term=transcript`)
- it exists with no clone: a bare brain session has a transcript and exchanges all the same
- it is the third grain of the brain ladder this repo declared before any clone (`define.term.brain.episodes`)
- a brain supplier other than claude has exchanges too; a clone is one host of a brain run, not the source

## .why the cursor and the watch are clone-scoped

- a cursor derives from one run: its positions are offsets into one clone's episode files
  (`rule.require.clone-scoped-artifacts-in-the-clone-dir`, the run half of `catalog.of=actor-clone-design`'s test)
- it is keyed by the clone (`[i001]`), and a clone publishes only its own exchange into its own copies (`[i006]`)
- the watch is a process; only a live clone has one (F21)

## .the test

> **"`<word>`, of WHAT?" picks the boundary. "who would lose it if the clone died?" picks the scope.**

| answer to "of what?" | boundary |
|---|---|
| the brain's own record, true with or without a clone | `brain.` |
| a process or a status only a live clone has | `clone.` |

## .the rejected peer: `clone.exchange` / `clone.exchange.cursor`

- reads as if the clone authors the exchange; it does not, the brain does
- would fork one concept in two: a later reader of a bare brain session's transcript would need a
  `brain.exchange` anyway, beside a `clone.exchange` for the same lines
- leaks the scope into the boundary, so a move of where cursors live would force a rename of what
  they read

## .enforcement

- a term over the brain's exchange qualified as `clone.` = **blocker**
- a cursor artifact kept outside its clone's dir = **blocker** (`rule.require.clone-scoped-artifacts-in-the-clone-dir`)
- a clone-only process qualified as `brain.` = **blocker**

## .see also

- `domain.terms/term=brain.exchange._.choice._.md` · `term=brain.exchange.cursor._.choice._.md` · `term=clone.watch._.choice._.md`
- `rule.require.boundary-qualified-terms` (bhrain/learner) — the boundary is a subdomain, never a role
- `catalog.of=actor-clone-design._.md` — the actor/clone placement test
- first settled in `ehmpathy/rhachet` `.behavior/v2026_12_05.feat-intake-cursors/` (F33)
