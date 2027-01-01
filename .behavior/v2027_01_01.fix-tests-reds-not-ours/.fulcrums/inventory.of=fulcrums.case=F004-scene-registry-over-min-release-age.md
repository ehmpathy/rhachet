---
rework: clean
revoke: two-way
---
# F004 — pnpm's `minimumReleaseAge` over a scene registry proxy

**fork.**
1. a local proxy registry whose `mature` mode rewrites `latest` to the newest version older than one day
2. set pnpm's `minimumReleaseAge` in the acceptance env, so pnpm skips a release too young
3. declare `rhachet` as `link:` to the repo in each fixture, so `upgrade` skips it (`getLocalRefDependencies`)

**taken.** 2, by measure. on pnpm 10.24.0 with `npm_config_minimum_release_age=1440`, `rhachet@latest` and bare `rhachet` landed 1.55.3, the newest release past the age, while `latest` named the 1244-minute-old 1.56.0 (vision § 2). one line in `jest.acceptance.globalSetup.ts`, no new infra. 3 would stop the suites from a test of the upgrade of rhachet itself, and leave peer role releases exposed.

**rework, clean.** one env line; a switch back to 1 would add infra, not unwire any.

**revoke, two-way.** test infra only.

**confidence 95%, why not 100%.** the fallback is pnpm's behavior, not ours; a pnpm upgrade could change it. it would then fail loud with `ERR_PNPM_NO_MATCHING_VERSION`, never pass in silence.

**verdict.** ruled by the wisher: measure first, build the proxy only on a no. the measure said yes.

**where.** `jest.acceptance.globalSetup.ts`.
