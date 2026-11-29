# F4 — hold the last dep cycle (D7) for upstream releases, over a prod-dep exclude

## .the fork

`test:lint:cycles` reports one cycle, inside `helpful-errors@1.5.3`. two prod dependencies pin it in
their latest releases (`emoji-space-shim@0.1.7`, `iso-price@1.2.0`). the upgrade pr cannot go green
until it clears. three ways out:

| option | what | cost |
|---|---|---|
| (a) hold | dispatch the bump upstream, wait for both releases, then bump here | the pr waits on two other repos |
| (b) exclude | add `helpful-errors` to `.dpdmrc.yaml` with a citation and a removal note | forbidden by `rule.forbid.dpdm-exclude-change` for a prod dep; only a human may overrule a rule |
| (c) replace | drop `emoji-space-shim` and `iso-price` from rhachet | a refactor of money and emoji code, far out of an upgrade's scope |

## .taken

(a). both upstream tasks are dispatched: `ehmpathy/emoji-space-shim#18`, `ehmpathy/iso-price#16`.

## .why

the rule names this exact case: a cycle in a prod dependency ships to consumers, so the fix goes
upstream or the dependency is replaced, never excluded. (c) is out of scope, so (a) is the only
option the driver is permitted to take.

## .rework

clean. if the human rules (b), the exclude is one yaml entry with a citation, removed once the two
releases land.

## .confidence — 80%, why not higher

the cycle in `helpful-errors@1.5.3` is a commonjs require cycle between two files of one package
that has shipped for months. its real harm to a consumer is likely nil, which makes (b), time-boxed,
a defensible human call. the rule allows no such weigh-up from the driver's seat.

## .where

`.route/v2026_11_18.declapract.upgrade/3.1.repair.test.defects.yield.md`, D7

## .verdict

open, filed with the commander (S2). one ask covers the overrule and the exclude scope for three
upgrades on this cycle rule; no director lifts it. meanwhile (a) holds: stone 3.1 stays blocked, and the
upstream fixes `emoji-space-shim#18` and `iso-price#16` stay open as the cure at cause. it closes when
the commander decides or both releases land.
