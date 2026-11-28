# F1 — stack on pr #847's branch

## .the fork
- (a) branch from main, port lines 1, 6, 10 on top of today's union-matcher wire, and let #847 conflict later
- (b) rebase this branch onto `beav/fix-dispatcher-wires-every-event`; the pr targets that branch, then retargets to main once #847 merges

## .taken
(b). #847 is open, green on every check, mergeable (read 2026-11-28 via `gh pr view 847`). it rewrites the same
dispatcher-wire transformers lines 1 and 6 touch (`asHookDispatchersOfRules`, `setHookDispatchersViaAdapter`). a
copy under (a) is the twin the wish forbids.

## .rework
clean. if the commander merges #847 first, a retarget to main is one click; if #847 is dropped, a rebase onto main
replays only this pr's commits.

## .confidence
85%. low part: the commander may prefer (a) so this pr can land alone.

## .where
the branch base, the pr base ref, and the pr body overlap section.

## .verdict
open
