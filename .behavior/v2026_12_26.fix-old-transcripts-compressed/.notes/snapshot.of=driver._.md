# where the driver stands — 2026-12-27

## .where

- branch `beav/fix-old-transcripts-compressed-v2`, cut from `origin/main @ 25ef1c4`; the route is bound to it
- stone `5.1.execution.from_vision` **passed** 2026-12-27 (round i004: l1 approved, l3 r10 + r11 exhausted with every concern absorbed, judge j1 ✓)
- stone `5.3.verification`: both gates lifted. the key gate closed on ci run 52178581398 (`561b8500`, `success`, the 7 key-gated suites `PASS`). self reviews in progress
- checkpoint commit `561b8500` is pushed, by the director's call. the pr is not open: the seaturtle token gets `HTTP 401` from github even after unlock. its body waits at `.notes/pr.body.md`
- the route's `.goals/asks.inventory.jsonl` stays out of every commit (a human unstaged it: it quotes a clock time, and `goal.guard` bars an edit). stage route files by name, never the whole route dir

## .the tier cure (#960), in this tree by the director's call (F11)

- `jest.integration.globalSetup.ts` sources `mode: 'lenient'`, as the acceptance tier does
- clamp `src/.test/infra/integrationTierKeyless.integration.test.ts`, with probe `src/.test/assets/keyless-clamp/probe.keyless.ts`: red on the strict tier, green on the lenient one
- retired `src/.test/assets/tempdir-clamp/jest.integration.keyless.config.ts`; `genTempDirPhysical` case8 [t0] runs on the real config, green
- the note for #960 is at `.notes/note.for=rhachet-960.md`. `gh issue comment` is not paved here, so a human posts it:

```sh
gh issue comment 960 --repo ehmpathy/rhachet --body-file .behavior/v2026_12_26.fix-old-transcripts-compressed/.notes/note.for=rhachet-960.md
```

## .the suite

- `rhx git.repo.test --what integration --scope transcript.skills --mode apply`: 43 passed; 15 snaps in `__snapshots__/transcript.skills.integration.test.ts.snap`, each read
- `[case2][t10]` clamps the full-reply recall: red with the 80-column cut, green without
- types, format, lint, unit (2244) all pass; this pr's 3 integration suites pass (72)

## .at the commit

- stage by explicit path: the probe, its suite and snap, `.behavior/v2026_12_26…`, the in-scope `.dream/` files, and the four tier paths. never the `.radio/record.1ea164d4668295b0.json` of another behavior, and never `pnpm-lock.yaml` (peer-key churn from the `bottleneck` re-link)
- close the stale dream `git-repo-test-scopes-no-suite-under-a-dot-dir`

## .the rulings on record

- F3: the ratio is an estimate on n=3, 6x to 10x (director)
- F8 omit the footnote · F9 leave the cells · F10 copy the scaffold this round (driver, on delegation)
- F11: the tier cure rides this pr (director)

## .gotchas met

- a rebase or a cutover that conflicts on `settings.of.repo.json` kills every bash call. only the director can reset it: `git.crew.reset`
- a hand rewrite of a permission file is refused by the classifier; never retry it
- an absorb can clear a stone's `blocked` mark
- a stance on a concern is final for its given; settle conceded vs disputed before the first call
