---
rework: clean
revoke: two-way
---
# F004 — the door as its own file, with no wait on 987

- **the fork**: write the cures into main's single `bin/hooks.dispatch.sh`; or into 987's split layout (`bin/hooks.dispatch/rules.sh`) and land after it; or put the door in a file of its own that the dispatcher calls
- **taken**: a file of its own, `bin/hooks.dispatch/door.sh`, called from `bin/hooks.dispatch.sh` in a line or two at each refusal. 987 splits the dispatcher into that same dir, so whichever of the two pulls lands second moves a few calls, and ports naught
- **rework**: clean. the door is one file; only its calls move
- **revoke**: two-way
- **confidence**: 85%. the calls sit beside refusals that 987 moves to `rules.sh`; each move is a line or two
- **where**: `1.vision.yield.md`, cure 2
- **verdict**: the wisher — do not wait for 987; the door is one file of its own, called in a line or two at each refusal, all in this one pull
