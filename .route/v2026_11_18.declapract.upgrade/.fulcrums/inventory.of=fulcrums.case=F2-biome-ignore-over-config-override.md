# F2 — biome-ignore per regex over a biome.jsonc override

## .the fork
- **per-line `biome-ignore`** on the 20 escape-strip regexes in `blackbox/cli/*.acceptance.test.ts`
- **`overrides`** in `biome.jsonc` that turn `noControlCharactersInRegex` off for `blackbox/**`
- **`stripVTControlCharacters`** from `node:util`, which covers only the full-strip sites and not the partial matchers (`[^\n\x1b]`, `(\x1b\[0m)?$`)

## .taken, why
per-line ignore. `biome.jsonc` is declapract-managed with no `.declapract.ts` beside it, so a re-apply may overwrite an override. the comments live in test files declapract never touches, and each one states why the control char is intended.

## .rework, why clean
comment-only lines in 8 test files; no behavior change.

## .confidence, why not higher
85%. a shared `stripPtyEscapes` test helper would dedupe the copies; that is beyond this stone.

## .where
`blackbox/cli/keyrack.*.acceptance.test.ts`, `blackbox/cli/upgrade.acceptance.test.ts`

## .verdict
best-guessed; open for review.
