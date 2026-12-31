# F9 — blackbox parity is built; a lookup variant, a type alias, and one shared hint stay unbuilt

## .the fork

the L3 lanes (5.1 r10, r11) and the 5.3 peer lanes raise items that ask for more of the same shape:

- (a) blackbox parity for the new `--as <self word>` refusals, and a masked snapshot for the `@:self` say tree
- (b) one lookup variant that throws on a miss, one `CloneRefAbsolute` type name, one outside hint instead of three caller constants

options: (1) do them in this pr · (2) leave them at the integration tier.

## .taken, why

(a) is built: `enroll.acceptance` case10 t4d–t4g snapshot the four self-word refusals through the built binary, and `clone.acceptance` snapshots the `@:self` tree. the other blackbox parity (`@self` outside a clone, the stale serial) stays at the integration tier: it adds only a subprocess hop for the same bytes (`invokeClone.integration` cases 19-21).

(b) stays unbuilt. the hint constants differ by what each verb's fix names (a flag on `boot`, a positional on `say` and `get`, a spawn path on `whoami`), so a shared constant would blur three fixes into one. a lookup variant and a type rename touch every reader of the lookup for no change in behavior, so they fail the CLEAN test (`rule.always.fix-forward-under-scouts-honor`).

## .rework, why clean

each is additive: a type alias, a wrapper op. none of this pr's code depends on the choice.

## .confidence

85%. the residual is whether the wisher wants the type split before this merges.
