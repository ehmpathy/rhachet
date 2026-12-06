# F1 — `@all.all.<KEY>` is not a shot for an org demand

- **the fork**: an org demand `ahbode.test.X` could probe a fourth shot `@all.all.X` (any org, any env), which completes the lattice; or stop at `@all.test.X`
- **taken**: stop at three. the wish and #913 name `@all.<env>.<KEY>` alone; the done-means list tests only that shape
- **rework**: clean — one more element in `getAllKeyrackProbeSlugs`; equality follows by derive (F3)
- **confidence**: 80% — the lattice argument is real (`@all.test.X` itself already falls back to `@all.all.X`), so a wisher may want it; no observed demand for it yet
- **where**: `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.ts`
- **verdict**: overruled (2026-12-04). an `@all` key covers every org, and `@all.all.<KEY>` is an `@all` key — so it is the fourth and last shot: exact · `<org>.all` · `@all.<env>` · `@all.all`. it carries its own clamp case
