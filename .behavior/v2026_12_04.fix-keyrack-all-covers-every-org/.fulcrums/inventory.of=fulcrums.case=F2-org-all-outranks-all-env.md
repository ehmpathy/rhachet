# F2 — `<org>.all.<KEY>` outranks `@all.<env>.<KEY>`

- **the fork**: when both `ahbode.all.X` and `@all.test.X` are held, which answers `ahbode.test.X`? org-specific-any-env, or any-org-env-specific
- **taken**: org first — shot 2 `ahbode.all.X`, then shot 3 `@all.test.X`
- **why**: matches the sudo precedent (`getAllSudoSlugsForKeyAsk.ts:62-69`: org, then `@all`) and #913's stated order. an org's own key is a deliberate act by that org's operator; `@all` is the shared default
- **rework**: clean — swap two elements; a probe-order unit test pins it
- **confidence**: 85% — the reverse is defensible (env is the axis keyrack guards hardest), but the cell needs both keys held, which is rare
- **where**: `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.ts`
- **verdict**: stands as taken (2026-12-04)
