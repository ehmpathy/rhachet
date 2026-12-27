# F11 — the integration tier's cure (#960) rides this pr

## .the fork

- **a**: cure the tier in this tree, in this pr: `jest.integration.globalSetup.ts` sources `mode: 'lenient'`, with its clamp, and the retired keyless config
- **b**: cure it on its own branch and pr, and leave this route blocked until that pr ships

## .taken

**a, ruled by the director** (2026-12-27): cure it in this tree now, clamp it, note it on #960, then run the suite and pass 5.1. no other crew is to be awaited for it.

## .why

- the suite of this route could not run at all on the strict tier, so this pr's proof waited on the cure either way
- the change is small: one line of the setup, the same lenient source the acceptance tier already uses. the failfast stays with each suite that reads a key (`genActor.brain.caseAskable`, `getContextOpenAI`), so `rule.require.failfast` (tests) still binds
- the clamp `src/.test/infra/integrationTierKeyless.integration.test.ts` proves it: red on the strict tier, green on the lenient one

## .rework

clean. the paths (`jest.integration.globalSetup.ts`, `src/.test/infra/integrationTierKeyless.integration.test.ts`, `src/.test/assets/keyless-clamp/`, the `genTempDirPhysical` case8 line, and the retired keyless config) split off onto their own branch with one cherry-pick, and no other file in this pr reads them.

## .confidence

100%: the director's call.

## .where

- `jest.integration.globalSetup.ts`
- `src/.test/infra/integrationTierKeyless.integration.test.ts`
- review `5.1…i003.r011` #1

## .verdict

ruled by the director: a.
