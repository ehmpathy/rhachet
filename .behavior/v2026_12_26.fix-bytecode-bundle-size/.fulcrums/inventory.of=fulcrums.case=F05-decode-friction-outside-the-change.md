# F05: decode friction in files outside the change

- **the fork**: (a) dispute the three `mech-decode-friction` blockers as out of scope · (b) fix them in this pr
- **taken**: (a)
- **why**: each blocker sits in `.husky/*`, `.github/workflows/report-slow-tests.sh`, `src/.test/useKeyrack.ts`, `src/.test/useWakeOfTestdb.ts` or `jest.integration.env.db.ts`. none is in `git diff --stat origin/main` on `beav/fix-bytecode-bundle-size-v2`: the review read them only through three commits the cutover left behind. a fix here would smuggle unrelated edits into a size fix
- **rework**: clean — the cited files are untouched by this change, so a later pr can take them alone
- **confidence**: 95% — the diff is the evidence; the only doubt is whether a re-run grades the same code
- **where**: `.reviews/peer/5.1.execution.from_vision._.review.i001.1d9176666cfd269625.r003._.taken.by_self.mech-decode-friction.md`
- **verdict**: —
