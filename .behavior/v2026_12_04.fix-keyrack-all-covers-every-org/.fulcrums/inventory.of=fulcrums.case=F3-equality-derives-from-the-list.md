# F3 — equality derives from the probe list, never mirrors it

- **the fork**: #913's cure says *mirror* shot 3 in `decideIsKeySlugEqual`; the alternative is to have `decideIsKeySlugEqual` read `getAllKeyrackProbeSlugs` and test membership
- **taken**: derive. `decideIsKeySlugEqual = getAllKeyrackProbeSlugs({ slug: desired }).includes(proposed)`
- **why**: `getAllKeyrackProbeSlugs.ts:6-12` records that readers of the probe order must share one list because a copy cannot fail loud when it drifts. `decideIsKeySlugEqual` is the reader that still holds a copy — and #913's defect would have half-recurred if only one copy got shot 3
- **rework**: clean — inline the list back, if a wisher prefers
- **confidence**: 95% — same behavior as the mirror for every input; it differs only in how a future shot propagates
- **where**: `src/domain.operations/keyrack/decideIsKeySlugEqual.ts:24`
- **verdict**: stands as taken (2026-12-04)
