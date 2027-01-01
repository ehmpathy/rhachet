---
rework: clean
revoke: one-way
---
# F005 — a new kind `release-unserved`, a `MalfunctionError`

**fork.** the kind's name and class:
- a new kind `release-unserved`, `MalfunctionError`, exit 1 (a retry cures it; the caller did no wrong)
- or merge it into `unclassified` with a tailored hint
- or keep `package-absent` and soften its hint

**taken.** a new kind. its cure is opposite to `package-absent`'s (wait vs fix the slug), so one kind with two cures would be an overload. exit 1 matches `rule.require.exit-code-semantics`: a retry may help.

**rework, clean.** one kind, one matcher, one hint.

**revoke, one-way.** `metadata.kind` reaches `--output json` consumers on release; the value becomes a public term.

**confidence 85%, why low.** the tarball url shape also matches a pinned version that never serves; `upgrade` asks only `@latest`, so the case cannot arise via `upgrade`, but another caller of the classifier could.

**where.** `src/domain.operations/upgrade/asNpmInstallFailureKind.ts`, `asNpmInstallFailureError.ts`.
