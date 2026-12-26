# F17: the tokenizer frame keeps the cli's shared error render

## .the fork

- (a) render the `js-tiktoken` absent frame as a treestruct (what, why, fix on `├─`/`└─` branches), apart from every other cli error
- (b) keep the render every rhachet cli error takes: the qualified header, the `helpful-errors` metadata as json, then `[args]`; fix only the words inside it

## .taken: (b)

- the render belongs to the cli's top-level error handler, which every command shares. a treestruct for one error makes it the one error that reads differently
- a cli-wide render change is a contract change for every hook and human that reads rhachet's stderr; it does not belong in a pr whose subject is the bundle size
- the words inside are fixed here: the hint names both package managers (`pnpm install, or npm install`), and the ambiguous `from` field that showed a consumer an internal `dist/` path is gone. the cause, bun's own message, still names the file the lookup began from
- the frame a human reads is now snapshotted from the real `roles cost` on a copy of the roles bundle (`tokenizer.absent` `[case2]`), so a later change to the shared render shows here too

## .rework: clean

the error handler renders metadata in one place; a treestruct there changes every error at once, with each cli snapshot resnapped.

## .confidence: 85%

a reader who wants a treestruct for every error wants it cli-wide, which is a dream, not this pr.

## .where

`src/domain.operations/brainCost/loadBrainTokenCounter.ts` · `blackbox/cli/tokenizer.absent.acceptance.test.ts` `[case2]`

## .verdict

best-guessed.
