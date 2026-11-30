# rule.require.clone-scoped-artifacts-in-the-clone-dir

> **an artifact that derives from one clone's run lives in that clone's dir:
> `<actor>/clones/serial=<serial>/`. never in a peer dir of the actor (`<actor>/boots/`,
> `<actor>/spawns/`, …), never keyed by serial anywhere else.**

the clone dir is where a clone already persists — its `identity.json`, its `history/`, its socket
name. one more artifact of that run goes beside them, under a subdir named for what it is
(`boot/` for the clone boot).

## .the test

> **"does this artifact derive from `{ brain, roles }`, or from this run?"**

| it derives from | it lives in | rule |
|---|---|---|
| `{ brain, roles }` | the **actor** dir, one file shared by every clone | `rule.forbid.per-clone-config` |
| this run — a spawn instant, a session, a transcript | the **clone** dir, `clones/serial=<serial>/` | this rule |

⇒ the two rules are one test with two answers. neither answer is a third dir.

## .why

- **one subject, one home.** a reader with a serial reads one dir and finds all of that clone;
  a second root keyed by serial is a second place to look and a second place to drift
- **the lifecycle is free.** a clone dir is made with the clone and reaped with it (`prune`), so an
  artifact inside it is reaped too. a peer root needs its own reaper, and an orphan is its default
- **the order is free.** the clone dir is made first and `identity.json` is written last, so a dir
  with no identity is never listed; an artifact inside it inherits that guard
- **a hook stays narrow.** a stop that concerns @this clone reads one dir
  (`rule.require.narrow-hooks-to-their-relevance`)

## .what does not move it

🔴 **a code constraint never moves a clone-scoped artifact out of the clone dir.** *"the writer
runs before the clone dir exists"*, *"the reader has no clone ref"*, *"the grant must name a
narrower dir"* — each is a defect in the writer, the reader, or the grant. fix that; the artifact
stays put.

| when… | then… |
|---|---|
| you would add `<actor>/<noun>/serial=<s>/` | 🔴 the strongest cue. it is `<actor>/clones/serial=<s>/<noun>/` |
| the writer runs before the clone dir is made | make the clone dir first, as `genCloneOndisk` does |
| a grant (`--add-dir`) must not reach the whole clone dir | grant the subdir: `clones/serial=<s>/boot` |
| a sweep must find every clone that has the artifact | list `clones/serial=*`, filter by the artifact's presence |
| you are unsure whether it derives from the run | read `catalog.of=actor-clone-design._.md` before you place it |

## .enforcement

- a clone-scoped artifact under any root other than `clones/serial=<serial>/` = **blocker**
- a peer dir of the actor keyed by clone serial = **blocker**
- a placement justified by a code constraint, where the constraint could be fixed = **blocker**

## .see also

- `rule.forbid.per-clone-config` — the other answer to the same test
- `catalog.of=actor-clone-design._.md` — the identity design and the on-disk tree
- `rule.require.narrow-hooks-to-their-relevance` — why one read of one clone dir is the target
