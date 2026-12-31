# F2 — slug `self` is reserved at enroll

## .the fork

the wish makes `@:self` address the caller. a clone enrolled `--as @:self` would then be unreachable by slug.

- (a) refuse `--as @:self` at enroll, with a hint to pick another slug
- (b) let a real clone named `self` win the lookup over the caller
- (c) do naught; the collision is rare

## .taken, why

(a). (b) makes `@:self` mean two things by context, against `rule.forbid.ambiguous-labels`. (c) leaves a silent misroute. a refusal at the one write path (enroll `--as`) is the structural enforcement.

## .rework, why clean

one check at the slug parse of `--as`; no caller depends on slug `self` today (grep: `@:self` appears nowhere in src).

## .confidence, why not higher

85%. an extant clone on some box may already carry slug `self`; it stays on disk and becomes reachable only by serial. acceptable, but unmeasured.
