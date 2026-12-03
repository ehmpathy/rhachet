# F10 — the cwd-repo assumption and the ref type split stay a caught dream

## .the fork

the arch-defects lane (5.1 r11) asks for two structural repairs after the budget of the lane:

- (a) make `@self` independent of the cwd (inject the repo path into the clone env, or ascend to the git root), and split `CloneRef` into an absolute type plus a resolver step
- (b) keep the hint repair, record the assumption, and leave both repairs to the caught dream `v2026_12_02.repair.clone-self-reads-the-cwd-repo-and-a-relative-ref-is-typed-absolute`

## .taken, why

(b). the cwd limit is shared by every clone verb, the peer path included, so a repair for `@self` alone would leave `say @:slug` on the old limit. the env key is a spawn contract change that reaches every clone brain, and the type split touches every reader of the lookup. both fail the CLEAN test (`rule.always.fix-forward-under-scouts-honor`): they ripple past #907, and the three outcomes of the wish stay true without them. the assumption is no longer silent: the stale-serial hint names it, and the dream records it with the shape of the fix.

## .rework, why clean

each repair is additive to the lookup: an env key, a root ascent, a type alias, a wrapper op. no code of this pr depends on the choice.

## .confidence

75%. the residual is whether the wisher counts `@self` from a subdirectory as part of "no refusal suggests an address that fails".
