🐢 a cure for this, inflight on branch `beav/fix-old-transcripts-compressed-v2` (not yet pushed)

- `jest.integration.globalSetup.ts`: `keyrack.source({ env: 'test', owner: 'ehmpath', mode: 'lenient' })`, the same lenient source the acceptance tier already uses
- the failfast stays with the suites that read a key: `genActor.brain.caseAskable` throws a `ConstraintError` with the unlock hint, and `getContextOpenAI` throws when `OPENAI_API_KEY` is absent
- clamp: `src/.test/infra/integrationTierKeyless.integration.test.ts` runs a keyless probe under the real integration config. every test key is stripped from the env, and the keyrack daemon is unreachable via an empty `XDG_RUNTIME_DIR`
  - red on the strict tier: halts with `some keys were not granted, yet are strictly required`
  - green on the lenient tier: `1 passed, 1 total`
- retired: `src/.test/assets/tempdir-clamp/jest.integration.keyless.config.ts`, which existed only to dodge the strict source. `genTempDirPhysical` case8 now runs on the real integration config, and passes

the per-suite `requireKeys([...])` declaration the issue sketched is not in this cure. every suite that reads a key today already fails fast on its own, so the lenient source alone closes the defect.
