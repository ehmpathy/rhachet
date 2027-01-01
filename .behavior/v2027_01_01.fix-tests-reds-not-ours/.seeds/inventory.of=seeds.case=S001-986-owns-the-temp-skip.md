# seed S001: #986 owns the `.temp` skip; this pull owns the rest of the race

## .said

#980: pull 986 carries one cure of your race: `build:ifstale` skips `*/.temp/*` now. leave that line to it. yours is the rest: the two link tests that write under `src/`, and any other way a build may write `dist` while a suite reads it

## .settled

- the `build:ifstale` line belongs to #986; this pull does not touch it
- the scope of the two link tests is overruled by S003: move no test, cure the writer

## .landed

| artifact | where |
|---|---|
| `1.vision.yield.md` | § 1, the search for other build paths |
| `.fulcrums/inventory.of=fulcrums.case=F008-cure-the-two-link-tests-not-all-temp-writers.md` | the fork on scope |
