---
disputes: mech-test-intent/i001/blocker.2, mech-test-intent/i001/blocker.5, mech-test-intent/i001/nitpick.5
rework: clean
revoke: two-way
confidence: 92%
---
# F337 — the v0 stitcher goes first, in this pull

- **fork 1**: `RoleSkill` is taken, by a skill of the v0 stitcher, which no one calls
  - (a) name ours otherwise, and leave two words for one concept
  - (b) remove the stitcher in a pull of its own, landed first
  - (c) remove it here, as part 0
- **taken**: (c), ruled by the wisher (S173)
- **fork 2**: where is the cut?
  - (a) by dir: all of `template/` goes too
  - (b) by need: whatever is a stitch, a weave, or a thread, or needs one, goes; whatever stands without one stays
- **taken**: (b). so `useTemplate` stays, and `genTemplate` goes, since it reads its variables off a thread
- **best-guessed within it**

  | point | guess | confidence | why |
  |---|---|---|---|
  | `Role.skills.refs` | `refs?: never[]`, read by no one | 95% | most published roles write `refs: []`, and must still compile and load |
  | `rhx ask --skill`, `--attempts`, `--concurrency` | gone; an unknown flag is refused | 92% | each was the stitcher's alone |
  | `rhx act --attempts` | stays, and finds its skill as `act` does with none | 90% | it finds one in `refs` today, which is empty from now on |
  | the release | a minor, as any `feat` here | ruled (S176) | exports of the published sdk go, which calls for a major by the letter. but a major asks each role package to widen its peer range for code no one calls |
  | the tombstone | written as the code goes, never before | 95% | it says which commit had it last, and that is known only then |

- **no release waits on another**: bhrain's registry, 0.46.0, calls `genRoleSkill` as it loads, through `thinker`, so it breaks under this release. the wisher accepts that; it blocks naught here (S176)
- **the rung**: eliminate
- **what it costs**: some 100 files in the diff, all of them gone in one commit of their own, so a reader can skip it
- **confidence**: 92%, ruled but for the table
- **where**: blueprint, part 0, and "what must come first, or stays open"
- **verdict**: ruled 2026-12-30; the table best-guessed
- reachable: no. there is no stitcher skill to run or to look up, and `genTemplate` and `genThread` are deleted.
- relevant: no. the change is the approved removal (S173, S176), and `5.3.verification.yield.md` lists it under each test whose claim changed.
- baseless: no. read blueprint part 0 (`invokeReadme.ts`: `--skill` goes) and the new cases that refuse `--skill` as an unknown option.
- reckless: no. the removal is in one commit of its own, which a revert takes out whole.
- orphaned: no. none, the new contract is asserted by message, and a variable left out is refused by name.
