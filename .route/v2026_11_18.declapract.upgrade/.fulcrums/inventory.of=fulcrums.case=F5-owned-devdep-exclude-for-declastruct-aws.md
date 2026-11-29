# F5 — keep the `declastruct-aws` devDep exclude, though the yaml prose says third-party only

## .the fork

`declastruct-aws` (an ehmpathy package) has a require cycle in its own dist, and drags in older aws-sdk
copies dpdm also flags. rhachet holds it as a devDependency and an optional peer.

| option | what |
|---|---|
| (a) keep the exclude | one `.dpdmrc.yaml` entry, cited to `ehmpathy/declastruct-aws#133`, dropped once it ships |
| (b) drop the exclude | the cycles count; they join D7 as an upstream blocker |

## .taken

(a).

## .why

`rule.forbid.dpdm-exclude-change` allows a devDependency exclude ("devDep addition to exclude = ok").
the template's yaml prose narrows that to a "third-party" devDependency. the rule is the law, the prose
its gloss; the owned-package remedy the prose implies (file upstream) is done in parallel.

## .rework

clean: delete one yaml entry, re-run lint, add the result to the D7 blocker.

## .confidence — 75%, why low

two sources disagree on whether an owned devDependency may be excluded, and a consumer who opts into the
peer does load the cycle. a reviewer who reads the prose as law would rule (b).

## .where

`.dpdmrc.yaml:17-23`; `review/self/for.3.1.repair.test.defects._.has-respected-dpdm-exclude.md`

## .verdict

stands as best-guessed (S2): the `declastruct-aws` exclude stays. the wider question of how far a dpdm
exclude may reach rides the commander's ask with F4.
