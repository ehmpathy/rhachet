---
disputes: repo-rules/i001/blocker.4, repo-rules/i001/nitpick.7, repo-rules/i001/nitpick.12, repo-rules/i004/nitpick.5, repo-rules/i004/nitpick.7
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F477: a test runs the built cli by its `node_modules/.bin` path

- **the fork:** `rule.forbid.node-modules-bin-rhx` says to run this repo's cli by `npx rhx`, and grades the direct path a blocker.
  (a) change each test, fixture skill body, and acceptance step to `npx rhx`; (b) keep the direct path where a test or a fixture plays a consumer
- **taken:** (b). the three sites stay: `roles.mech.day` and `mech.bundle` (blocker.4), the two acceptance suites that type the path (nitpick.7), the fixture skill bodies of the keepers suite (nitpick.12)
- **why not (a):** the rule's own ground is that a test should meet the cli as a consumer does. a consumer's hook runs `./node_modules/.bin/rhachet` or `rhx`, and
  `assertRegistryHooksNoNpx` (in `repo introspect`) refuses `npx` in a role's hook for its cost. so the direct path is the one a consumer meets
- reachable: yes. each site is a literal of that path in the tree now
- rational: yes. a test that meets the cli by the consumer's path proves that path
- relevant: no. the rule's purpose is met by the direct path, since a hook may not use `npx`
- baseless: no. checked the rule file, `assertRegistryHooksNoNpx.ts` (its fix line names `./node_modules/.bin/rhachet`), `REPO_THIS_BUDGET_HOOK_COMMAND` in `asRepoThisSweepCarrierRole.ts`, and the literal in each of the three sites
- reckless: no. a later move to `npx rhx` is a text change per site, and no snapshot moves
- orphaned: no. none, each site still runs a real cli
- **one claim of the drafts left out:** they said `npx` is npm, so `rule.forbid.npm-in-tests` bars it. that rule's text is about installs and names no `npx`. the ground above does not lean on it
- **confidence:** 65%. the rule is plain, and our ground is a view of its purpose. the hook command the product writes is `rhachet`, with `rhx` the alias a role's own hook uses
- **where:** `blackbox/cli/roles.mech.day.integration.test.ts`, `blackbox/cli/mech.bundle.acceptance.test.ts`, `blackbox/cli/roles.mech.budget.acceptance.test.ts`, `blackbox/cli/roles.mech.reports.acceptance.test.ts`, `blackbox/cli/roles.skills.keepers.acceptance.test.ts`
- **verdict:** null
