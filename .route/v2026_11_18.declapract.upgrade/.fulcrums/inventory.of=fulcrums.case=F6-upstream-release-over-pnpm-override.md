# F6 — cure D7 by two upstream patch releases, over a pnpm override

## .the fork

D7 must be cured in this tree, with no exclude and no overrule (S3). two cures fit that letter:

| option | what | effect |
|---|---|---|
| (a) upstream releases | `emoji-space-shim` and `iso-price` each publish a patch that pins `helpful-errors` ≥1.7.3; rhachet bumps both | the cycle leaves this tree and every consumer's install |
| (b) pnpm override | `pnpm.overrides` forces `helpful-errors@1.7.3` under both packages, in this repo only | the lint goes green here; a consumer of the published rhachet still resolves `helpful-errors@1.5.3` through both packages, since overrides do not propagate |

## .taken

(a). the two releases are named to the director for dispatch: `ehmpathy/emoji-space-shim` (#18) and
`ehmpathy/iso-price` (#16).

## .why

`rule.forbid.dpdm-exclude-change` forbids the exclude because a prod dependency's cycle ships to
consumers. (b) leaves that harm in place exactly as the exclude would, and only quiets the check in this
repo: a workaround by `rule.forbid.workarounds` ("did the cause change, or only my input to it?").

## .rework

clean. (b) is one `package.json` block plus a lock refresh, removed once (a) lands.

## .confidence — 90%, why not higher

S3 asks for the cycle "cured in this tree", and (b) does cure this tree's `node_modules`. a reader could
take the director to mean (b) is enough; it is a defensible stopgap if (a) cannot land well before the deadline.

## .where

`3.1.repair.test.defects.yield.md`, D7

## .verdict

open; (a) proposed to the director, with (b) named as the stopgap only the director may choose.
