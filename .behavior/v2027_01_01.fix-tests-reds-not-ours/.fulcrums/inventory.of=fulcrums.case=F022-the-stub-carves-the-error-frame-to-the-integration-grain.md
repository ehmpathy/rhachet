---
disputes: ergo-acceptance-journey-coverage/i001/nitpick.2
confidence: 88%
verdict: null
rework: clean
revoke: two-way
---
# the stub carves the error frame to the integration grain

the reviewer asks for an acceptance test of the release-unserved frame and of the skip and failure frames of the skill.

- reachable: no. no acceptance test can make npm withhold a tarball on cue, and an acceptance file that sets a `pnpm` stub breaks `rule.forbid.faked-or-quarantined-acceptance`; the reviewer names that rule and grades the point a nitpick for it
- rational: no. both files call the real entrypoint (the compiled binary, the real `.sh`) and snapshot what a human reads, so the journey is walked; only the package manager is a stub
- relevant: no. the real acceptance suite of the upgrade runs against the real registry in CI and stays as it was; the decision to carve the negative variant to the integration grain is in the header of the suite, with what the stub cannot prove
- baseless: no. the header of `upgrade.release-unserved.integration.test.ts` says so, and the scene test `pnpmActsOnReleaseAge` pins the real words of the package manager
- reckless: no. a wrong dispute costs one more test, which the reviewer may name again
- orphaned: no. none, the carve is said where a reader meets the suite
