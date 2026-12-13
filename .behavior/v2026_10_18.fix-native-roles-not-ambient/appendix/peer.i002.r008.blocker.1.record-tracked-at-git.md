# peer i002 r008 blocker.1 — the repo actor record is tracked, proven at the git level

the claim: `.agent/.actors/actor.via.repo=ambient/actor.json` is tracked by git, through both
gitignore writers.

| writer | proven by | assertion |
|---|---|---|
| the repo `.gitignore` negation (`setRepoActorBrainDir`) | `src/domain.operations/init/boots/setRepoActorBrainDir.integration.test.ts` [case1] t0 | `getOneIsPathIgnoredByGit({ path: '.agent/.actors/actor.via.repo=ambient/actor.json' })` is `false` |
| the `.actors/.gitignore` self-ignore (`findsertAgentEphemeralGitignore`) | `src/domain.operations/invoke/link/findsertAgentEphemeralGitignore.integration.test.ts` [case5] t0, line 230 | the same path, `false`, through the real self-ignore |

both read git (`git check-ignore`), never the gitignore text. the run on 2026-10-25:
`rhx git.repo.test --what integration --scope 'path://src/domain.operations/(init/boots/setRepoActorBrainDir|invoke/link/findsertAgentEphemeralGitignore)' --mode apply`
→ 3 suites, 32 passed, 0 failed.
