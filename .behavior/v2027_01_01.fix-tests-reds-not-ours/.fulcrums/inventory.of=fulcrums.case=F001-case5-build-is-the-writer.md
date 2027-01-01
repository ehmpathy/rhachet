---
rework: clean
revoke: two-way
---
# F001 — the `[case5]` build is the writer

**fork.** name the writer by the timeline of one failed run, or first run the shard with `dist/` read-only and let the writer name itself.

**taken.** named by timeline, in both red runs: `test.acceptance.credfree.integration.test.ts` ran 14.9s, with the red 9.1s in (run 53011294902), and 17.8s, with the red 8.6s in (run 53035450533). it is the one suite in the shard with a build step (`build:ifstale` → `build:inplace`).

**rework, clean.** the read-only clamp (F003) runs in this same pull; if it names a second writer, that writer is cured here too.

**revoke, two-way.** no release, no public term.

**confidence 92%, why low.** two timelines agree, but a timeline is a correlate; the read-only run is the record that confirms it.

**where.** `1.vision.yield.md` § 1.
