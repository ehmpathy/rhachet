# domain.term.choice.reason: clone.reboot

## .etymology

`reboot` is the word an operator already uses for "end it, start it again, so it loads the new
config". it composes with the extant `boot` noun: a clone boots on a boot, and a reboot boots it
on the current one. one root, three forms (`boot`, `booted`, `reboot`), so a reader learns the
family once.

rejected:

- `respawn` — `spawn` names the process birth (`term=spawn`), not the boot a clone loads. a
  respawn reads as "a new process", which says naught of the system prompt, the one fact the cure
  changes. it also forced a second noun (`spawn boot`) beside `boot` for one concept
- `restart` — names the process, again, not the boot
- `refresh` — already names a terminal repaint (`duct.refresh`, a view repair); an overload

## .disputes

### dispute: respawn — raised 2026-11-30 — status: RESOLVED (reboot wins)
- raised.by  = the commander, on ehmpathy/rhachet#770 (r4734371935, r4734385242)
- claim      = `reboot` is the term for this act; `spawned` is a synonym of `booted`
- counter    = `respawn` named the act first in this route
- resolution = `reboot` is canonical; `respawn` and `spawned` (for a boot) are forbidden synonyms.
  `spawn boot` became `clone boot`, the meta field `spawned` became `booted`

## .evidence

the act, as a timeline:

- given a clone booted on boot `a`, and the actor's boot then rendered to `b`
- when the clone compacts, it loads the drift file `a → b` into its conversation; its system prompt
  is still `a`
- when the clone reboots (exit, then `rhx enroll`), its system prompt is `b`, and its drift is empty

measured in `blackbox/cli/brain-dir-boot.journey.acceptance.test.ts` (the `/compact` case): after a
compaction the system block is still the old boot, and the edit rides the messages.
