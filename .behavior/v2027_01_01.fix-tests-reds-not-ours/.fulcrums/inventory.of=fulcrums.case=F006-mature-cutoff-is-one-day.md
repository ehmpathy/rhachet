---
rework: clean
revoke: two-way
---
# F006 — the release age is one day

**fork.** the age past which pnpm trusts a release: ten minutes (the one lag seen), an hour, or a day.

**taken.** one day, as the env literal `npm_config_minimum_release_age=1440` in `jest.acceptance.globalSetup.ts`. the seen lag was 10+ minutes on a 98.7 MB tarball; a wide margin costs naught, since the suites test the upgrade, not freshness. it also matches pnpm 11's own default (1440 minutes).

**the two numbers.** the error hint tells a human to retry in fifteen minutes, and the guard of the suites is one day. they answer two questions: how long a human should wait before one more try (fifteen minutes, past the one sample of about ten), and how old a release must be before a suite trusts it (a day, a wide floor). a wrong fifteen is benign, since the hint adds "if it fails again, read the release page on npm". the assumption is this one sample of lag, and it is itemized here.

**rework, clean.** one literal.

**revoke, two-way.** test infra.

**confidence 80%, why low.** one lag sample.

**where.** `jest.acceptance.globalSetup.ts`.
