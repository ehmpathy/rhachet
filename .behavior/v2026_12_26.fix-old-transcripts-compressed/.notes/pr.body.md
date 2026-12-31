## what this builds

a decision, with proof, on whether rhachet can keep old clone transcripts compressed and still resume them (ehmpathy/rhachet#937).

- **the decision**: compress in place to `<session>.jsonl.zst`; inflate before any resume. claude reads only `<session>.jsonl`, so a resume must inflate first
- **the ratio**: zstd -3 takes a transcript to a sixth to a tenth of its bytes (an estimate on n=3)
- **the proof**: `rhx transcript.resume.probe` opens its own trial session, compresses it, and shows a `.zst`-only `--resume` is refused, while the same session resumes byte-identical after an inflate. it never reads, moves, or rewrites a real transcript
- **the costs on record**: the `/resume` picker does not list a compressed session, and `--continue` with the newest session compressed opens a blank one with no error. the follow-up sweep owns both

the record: `.behavior/v2026_12_26.fix-old-transcripts-compressed/1.vision.yield.md`, `5.1.execution.from_vision.yield.md`, and `5.3.verification.yield.md`.

ci on the final head: https://github.com/ehmpathy/rhachet/actions/runs/52183281691, every job `success`. the 7 suites that read `XAI_API_KEY` or `OPENAI_API_KEY` each `PASS` on ci, which has both keys.

## the tier cure — rhachet#960

this pr also cures rhachet#960, since the probe suite could not run on a host that lacks a key it never reads.

- `jest.integration.globalSetup.ts`: `keyrack.source({ env: 'test', owner: 'ehmpath', mode: 'lenient' })`, the same lenient source the acceptance tier already uses
- the failfast stays with the suites that read a key: `genActor.brain.caseAskable` throws a `ConstraintError` with the unlock hint, and `getContextOpenAI` throws when `OPENAI_API_KEY` is absent
- clamp: `src/.test/infra/integrationTierKeyless.integration.test.ts` runs a keyless probe under the real integration config. every test key is stripped from the env, and the keyrack daemon is unreachable via an empty `XDG_RUNTIME_DIR`
  - red on the strict tier: halts with `some keys were not granted, yet are strictly required`
  - green on the lenient tier: `1 passed, 1 total`
- retired: `src/.test/assets/tempdir-clamp/jest.integration.keyless.config.ts`, which existed only to dodge the strict source. `genTempDirPhysical` case8 now runs on the real integration config, and passes

the per-suite `requireKeys([...])` declaration the issue sketched is not in this cure. every suite that reads a key today already fails fast on its own, so the lenient source alone closes the defect.

## merge

a checkpoint for its ci run. the merge stays with the commander.
