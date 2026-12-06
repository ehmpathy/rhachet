# F10 — the repo-sweep org filter reads the slug that served, and the other verbs keep the plain one

- **the fork**: a reviewer asks that one org filter serve `get --for repo`, `list`, `status`, and
  `unlock`, with the asked slug on each attempt, so `--org <org>` cannot differ between verbs
- **taken**: no. the sweep is the only verb whose attempts serve a manifest's own demands, so an
  `@all` slug among them is a machine-wide key that served one. `list`, `status`, and `unlock` read
  the host's own keys and never ask a demand, so the plain filter is right for them, and a widened one
  would surface every `@all` key under `--org <org>`. the named difference is stated in the
  operation's note
- **rework**: clean — the asked slug as a field on the attempt, plus the filter; no caller
  depends on its absence
- **confidence**: 70% — one filter with an explicit coverage input reads better at each call site, and
  a human may want it
- **where**: `src/domain.operations/keyrack/cli/getAllKeyrackAttemptsForOrg.ts`,
  `src/domain.operations/keyrack/cli/getAllKeyrackSlugsForOrgFilter.ts`
- **verdict**: —
