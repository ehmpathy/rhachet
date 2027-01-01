# seed S001: #986 owns the `.temp` skip; this pull owns the rest of the race

## .said

#980: pull 986 carries one cure of your race: `build:ifstale` skips `*/.temp/*` now. leave that line to it. yours is the rest: the two link tests that write under `src/`, and any other way a build may write `dist` while a suite reads it

## .settled

- the trigger of the mid-run build is named: temp files that tests write under `src/**/.temp/` look newer than `dist/.build.stamp`, so `build:ifstale` inside `[case5]` runs `build:inplace`
- the `build:ifstale` line belongs to #986; this pull does not touch it
- this pull owns: no test writes under `src/`, and no other path lets a build write `dist/` while a suite reads it

## .landed

| artifact | where |
|---|---|
| `1.vision.yield.md` | § 1, the trigger and part d |
| `.fulcrums/inventory.of=fulcrums.case=F008-cure-the-two-link-tests-not-all-temp-writers.md` | the fulcrum on scope |
| `.cascades/CL001-build-ifstale-reads-stale-on-a-fresh-build.md` | dropped |
| `.cascades/CL002-tests-write-temp-dirs-under-src.md` | the other ~55 temp writers |
