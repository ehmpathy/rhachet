# seed S003: move no test, cure the writer

## .said

#980, your question is ruled: none of the three. move no test. cure the writer. the writer is case5, which runs the skill, which runs `test:acceptance:locally`, which runs `build:ifstale`; no other integration test reaches a build. verify that first, by a run of the shard with `dist/` read-only. the temp dirs only decide whether that build runs, so some 55 tests and `genTestTempDir` need no change. cure it there: a run of the skill from inside a suite must not build, since the suite has its `dist/` already. how the skill is told so is your pick. do not rely on the skip of 986: `find` lists dirs, so a new `.temp/<name>` renews the date of `.temp`, and a new `.temp` renews its parent. do not cure that with `-type f`: a renamed source keeps its date. once 986 is in main, close the dream `link-tests-temp-dirs-under-src-trip-a-mid-run-build` with this cure. the proof: `dist/` read-only through the whole shard, and green. #978 stays in the same pull.

## .settled

- the writer is the build in `[case5]`; no test moves, `genTestTempDir` stays
- the cure sits in the skill: a suite-run builds naught; the signal is the driver's pick
- the `.temp/` skip of #986 is no cure, nor is `-type f`
- the proof is the shard green with `dist/` read-only
- #978 stays in this pull

## .landed

| artifact | where |
|---|---|
| `1.vision.yield.md` | § 1, the cure and why the skip is no cure |
| `.fulcrums/inventory.of=fulcrums.case=F002-suite-run-of-the-skill-runs-no-build.md` | the signal |
| `.fulcrums/inventory.of=fulcrums.case=F008-cure-the-two-link-tests-not-all-temp-writers.md` | the verdict |
| `.cascades/CL002-tests-write-temp-dirs-under-src.md` | dropped |
| `.cascades/CL003-close-the-link-tests-dream-once-986-lands.md` | the dream close |
