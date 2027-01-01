---
rework: clean
revoke: two-way
---
# F006 — the `mature` cutoff is one day

**fork.** the age past which the scene registry trusts a release: ten minutes (the one lag seen), an hour, or a day.

**taken.** one day. the seen lag was 10+ minutes on a 98.7 MB tarball; a wide margin costs naught, since the suites test the upgrade, not freshness. it also matches pnpm 11's own default (1440 minutes).

**rework, clean.** one constant.

**revoke, two-way.** test infra.

**confidence 80%, why low.** one lag sample.

**where.** `genFakeNpmRegistry`.
