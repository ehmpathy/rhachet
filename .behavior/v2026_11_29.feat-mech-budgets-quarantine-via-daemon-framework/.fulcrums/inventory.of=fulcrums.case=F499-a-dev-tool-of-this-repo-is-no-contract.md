---
disputes: ergo-contract-snapshots/i002/blocker.12
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F499: a dev tool of this repo is no contract

- **the fork:** fifteen skills under `.agent/repo=.this/role=any/skills/` are new or changed, and a reviewer wants every output of each in a snapshot, as a user's contract has.
  (a) a snapshot suite per skill; (b) prove the refusals, where a quiet wrong answer misleads, and leave the rest
- **taken:** (b). `grep.skills.integration.test.ts` snaps each refusal of the four that read a path or a pattern, and `unknown-flag-refusal.integration.test.ts` reads every skill here for a flag it drops
- reachable: yes. the words of a tool can drift
- rational: no. its readers are whoever works in this repo, and they see the tool's text as they run it
- relevant: no. the rule is for what a consumer meets. these skills are in no package: `.agent/repo=.this` is not among the files that rhachet publishes
- baseless: no. checked `files` in `package.json`, and the two suites above
- reckless: no. a suite can come with the next change of any one of them
- orphaned: no. none, no consumer meets these words
- **confidence:** 75%. low, since a tool that others lean on daily, as `test.under-unit-config`, does have such a suite
- **where:** `.agent/repo=.this/role=any/skills/`
- **verdict:** null
