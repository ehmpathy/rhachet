---
from: self
repo: ehmpathy/rhachet
task: dropped. it is #980, cured in pull 991
---
# clone.say.slowbox goes red: the cli loads a dist file with an unrewritten `@src/` import

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

## what happened

two pushes that changed no clone code went red in ci on one test,
`blackbox/cli/clone.say.slowbox.integration.test.ts` `[case2]` `[t2]`, which expects exit 0 from
`clone get --what buffer --output json` and got 1 (job 164881680469 of run 53242753119, job
164887877656 of run 53244693793, and job 164889950077 of run 53245318343, each shard 3 of 3). the
same code went green on a rerun of the first, and on the first try of 16d1d1a0: red on three of
five tries, with no code change between them.

in each log the stderr of that call is a module-loader error; the third names
`@src/domain.objects/ContextCli` instead, a second file in the same window:

```
Error: Cannot find module '@src/infra/git/getGitRepoRootOrNull'
  - dist/domain.objects/ContextCli.js
  - dist/domain.operations/config/genContextConfigOfUsage.js
  - dist/contract/cli/invoke.js
  code: 'MODULE_NOT_FOUND'
```

so the cli ran a `dist/ContextCli.js` that still had the `@src/` alias. `build:compile:tsc` writes
that alias with `tsc`, and `tsc-alias` rewrites it after. earlier cli calls in the same job ran
clean, so the file was right before, and wrong at that moment.

## the layer that should have caught it

the test run, not the test. a `dist/` that a second write changes while the suite reads it lets any
cli test fail on whichever file is mid-write. what writes `dist/` in the shard is not yet found:
no test names `build:ifstale` or `build:inplace`, so the owner's first step is to find the writer.
`rule.forbid.builds-while-a-blackbox-run-is-inflight` names the hazard, but only as conduct.

## an idea, to be skepticized

the shard makes `dist/` read-only once its one build ends, so a second writer fails loud at its own
line, not at a reader's.
