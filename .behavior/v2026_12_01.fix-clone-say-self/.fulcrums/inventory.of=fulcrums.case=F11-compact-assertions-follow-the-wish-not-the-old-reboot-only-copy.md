# F11 — the old reboot-only assertions follow the wish, not the old copy

## .the fork

the drift notice, nudge, and readout once said a clone cannot compact itself, and a reboot is the one cure. each carried a `not.toContain('/compact')` assertion that pinned that claim. the wish reverses it: the notice names `rhx clone say @self --what /compact`.

options: (1) keep the old assertions and refuse the new copy · (2) replace each with a positive assertion of the new copy, with the reboot kept as the last leaf.

## .taken, why

(2). the old assertions encoded a claim the dogfood overturned (a clone compacts through `rhx clone say @self --what /compact`, exit 0), and the wish names the new copy as the outcome. the intention each test carried survives: the notice names the drift, names the cure that works, and names the reboot last. invariant i1 stays true for the cases where a compaction loads no brief (capped, outside-only, unrecorded): those copy variants offer no `/compact`, and their tests keep the negative assertion.

## .rework, why clean

the copy is one leaf block in one builder (`asCloneBootDriftLines`); a revert drops the block and restores the old assertions.

## .confidence

92%. the wish is the record.
