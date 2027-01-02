# F245 — no rewrite of a manifest drops a guard's form

- **amended by F247**: while a role is at fault, a hook of the older form never changes a rule of the form `triggs`
- **fork**: F236 writes a rule's form on the `#` line above it. three rewrites would drop it: each sync's last step turns every rule into a declared hook and back; the repair of a corrupt manifest reads the rules without their `#` lines; and a hook that
  is declared in both places is one, with no word on which form it has
  - (a) name the three, and trust that there is no fourth
  - (b) make the compiler find them
- **taken**: (b)
  - `form` is required on `HookDispatchRule`, with no default. each place that makes a rule must say it, or it won't compile
  - on `BrainHook` it stays optional, since a brain's own package makes those too: none said is `onBrain`
  - the way back, `asBrainHookOfHookDispatchRule`, carries it. the repair reads each line of a rule with the `#` line above it, so a sound rule beside a corrupt one keeps its form
  - a hook declared in both places has the form `triggs`, and a hook whose form alone changed is an update, so an init writes it
- **the rung**: constrain
- **amends**: F138, F236
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, the file tree under `brains/dispatch/`; `[i016]`
- **verdict**: best-guessed 2026-12-30, from a peer review
