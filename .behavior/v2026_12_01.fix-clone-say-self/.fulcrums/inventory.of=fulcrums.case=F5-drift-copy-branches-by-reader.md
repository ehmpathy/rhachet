# F5 — the drift copy branches by reader

## .the fork

the wish: the notice names `rhx clone say @self --what /compact` as a way a clone compacts itself. but `@self` means the reader's own clone, and a supervisor clone can read a peer's readout.

- (a) one line for all readers, `@self` only
- (b) reader-aware: the inspected clone reads `@self` bare; every other reader reads the concrete `@:<addr>` command first, then `/compact`, then `@self` scoped "from inside it"
- (c) the concrete address only; no `@self` in copy

## .taken, why

(b). (a) lets a supervisor paste `@self` and compact itself: exit 0, verdict `enqueued`, the wrong clone, no refusal possible. (c) drops the self route the wish requires. (b) names `@self` everywhere, and keeps the one paste a peer may make safe (`rule.prefer.prevent-over-correct`).

## .how the reader is known

the face decides first. a nudge is a hook `systemMessage` the human reads, so its reader is always `other` — even though the stop hook runs inside the clone with the clone's own serial (`invokeRolesCost.ts:197`, `setCloneBootDriftNoticeForStop.ts:28-36`). a derivation from serials alone would hand the human the bare `@self` line. only `inspect` compares the caller serial to the inspected serial: equal → `self`, else `other`.

## .rework, why clean

`asCloneBootDriftLines` gains a `reader: 'self' | 'other'` input; callers are `invokeCloneBoot` (derives it) and `setCloneBootDriftNoticeForStop` (passes `other`). a flip to (a) or (c) is copy and snapshots only.

## .confidence, why not higher

85%. the three-leaf branch is longer than the one line the wish pictures; the wisher may prefer brevity and accept the supervisor risk.
