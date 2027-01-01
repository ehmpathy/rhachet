---
rework: dirty
revoke: two-way
---
# F004 — scene registry proxy over pnpm `minimumReleaseAge`

**fork.**
1. a local proxy registry (`genFakeNpmRegistry`) whose `mature` mode rewrites `latest` to the newest version older than one day
2. set pnpm's `minimumReleaseAge` in the fixture env, so pnpm skips a release too young
3. declare `rhachet` as `link:` to the repo in each fixture, so `upgrade` skips it (`getLocalRefDependencies`)

**taken.** 1. the wish's done-when needs a scene that serves the 404 anyway; the same proxy cures the suites. it does not rest on the pnpm version: the docs that say 2 falls back to an older version read as pnpm 11, and the repo pins pnpm 10.24, where the `@latest` fallback is unmeasured. 3 stops the suites from a test of the upgrade of rhachet itself, and leaves peer role releases exposed.

**rework, dirty.** the upgrade suites (three files) get wired to the proxy; a switch to 2 later unwires them.

**revoke, two-way.** test infra only.

**confidence 75%, why low.** 2 may be one line, if pnpm 10.24 falls back on `@latest`. not measured. a measure at execution may flip this.

**where.** `blackbox/.test/infra/`, `blackbox/cli/upgrade*.acceptance.test.ts`, `blackbox/cli/rhx.acceptance.test.ts`.
