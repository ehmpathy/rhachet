# F5 — shots 3–4 gate on `isKeyrackSlugRepoBound`, not `isKeyrackSlugMachineWide`

- **the fork**: the vision says skip shots 3–4 when the slug is machine-wide. the two predicates
  differ on one class: a three-segment name with no valid env (`my.api.KEY`), which is bare. under
  the vision's word it would gain `@all.api.KEY` probes; under repo-bound it gains none
- **taken**: repo-bound. a bare name names no org, so there is no org for `@all` to cover; and
  `asKeyrackSlugOrgKind` is the one parser both predicates share, so the gate cannot disagree with
  the rest of keyrack about what an org is
- **rework**: clean — swap one predicate in `getAllKeyrackProbeSlugs.ts`
- **confidence**: 90% — no reader asks a bare dotted name through the probe list today
- **where**: `src/domain.operations/keyrack/reach/getAllKeyrackProbeSlugs.ts`
- **verdict**: —
