# F7 — keep the named org-swap leaves, the same-layer predicate, and the paved caselist test shape

- **the fork**: reviewers press three shapes the other way: inline `getAllKeySlugsWithOrg` into the
  orchestrator (one caller; `rule.prefer.wet-over-dry`), move `isKeyrackSlugRepoBound` down into
  `domain.objects` (layer purity), and swap the caselist test shape for explicit `then` blocks
- **taken**: keep all three. a round-1 blocker asked for the named leaf (an inline pipeline in an
  orchestrator is decode friction), so inline would reopen it; `isKeyrackSlugRepoBound` shares one
  parser, `asKeyrackSlugOrgKind`, with its twin predicate (F5), so it moves with that parser or not
  at all; the caselist is the paved shape for transformer tests and the extant peer tests use it
- **rework**: clean — each is a local change that touches no caller of the probe list
- **confidence**: 75% — each is a taste call between two rules, and the reviewers split on them
- **where**: `src/domain.objects/keyrack/getAllKeySlugsWithOrg.ts`, `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.ts`, the two `*.test.ts` caselist files
- **verdict**: —
