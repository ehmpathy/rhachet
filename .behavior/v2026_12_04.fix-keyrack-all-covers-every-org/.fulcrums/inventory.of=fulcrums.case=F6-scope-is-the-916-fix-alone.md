# F6 — this branch carries the #916 fix alone; the daemon handshake and the org-less tip go to their own pr

- **the fork**: round-1 and round-2 reviewers ask for more than the fix: a daemon version handshake
  (so a live daemon never answers from stale code), an org-less tip on the absent render, and a
  `ConstraintError:` qualifier on the strict refusal header. each is real, and each widens the diff
  past the one defect the wish names
- **taken**: keep the line. the director's directive, after F4: the outcome is a branch on `main`
  that carries only the #916 fix, and peer review is graded on that fix alone. so the daemon
  handshake, the org-less tip, and the header qualifier (a render that two sources print, in
  `invokeKeyrack.ts` and `sourceAllKeysIntoEnv.ts`, each pinned by extant snapshots) are separate
  changes, each its own pr. the daemon handshake is caught as
  `.dream/v2026_12_04.fix.keyrack-daemon-respawns-on-a-version-change.md`
- **the sdk twin is not deferred**: round 2 asked for it again, and the twin landed. it found a
  defect in this fix's reach: `get --for repo`, the read `keyrack.source()` shells to, dropped an
  `@all` answer in its org filter, so the strict gate passed over an empty set. fixed in
  `getAllKeyrackAttemptsForOrg`
- **rework**: clean — each deferred item lands as its own pr, and none touches the fix
- **confidence**: 85% — the director's directive names the scope; whether a reviewer reads a tip or
  a header as part of the fix is a judgment
- **where**: `.dream/`, `src/contract/cli/invokeKeyrack.ts`, `src/domain.operations/keyrack/sourceAllKeysIntoEnv.ts`
- **verdict**: ruled by the director's scope directive (option 1 of F4)
