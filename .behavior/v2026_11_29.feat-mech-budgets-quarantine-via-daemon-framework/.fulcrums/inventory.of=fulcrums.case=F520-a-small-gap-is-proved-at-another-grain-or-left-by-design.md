---
disputes: ergo-acceptance-journey-coverage/i003/nitpick.3, nitpick.4, nitpick.5, nitpick.6, nitpick.7, nitpick.8, nitpick.9, nitpick.10, nitpick.13, nitpick.14, nitpick.16, nitpick.17, nitpick.20
rework: clean
revoke: two-way
confidence: 58%
verdict: null
---
# F520: a small gap is proved at another grain, or left by design

- **the fork:** thirteen nitpicks ask for one more snapshot, test, or guard at a place the change touched. each is named below with why it is left.
  (a) a case for each; (b) leave where the fact has a proof at another grain, or the code is so by design, and one is stale
- **taken:** (b), for these:
  - nitpick.3 to .5 (the lines `slowed`, `alive now`, `kept up`, the grove `budgets =`, the truncation, and the refusals of `genContextMechVerb`): each line is of a readout whose caster has its own unit suite, and the acceptance case4 [t2] and case5 [t0] assert the line by text. a snapshot of each needs a new scene in the report fixtures. this was false of one: `no worktree is at <dir>` was in no test. it is snapped now, in `invokeSet.integration.test.ts` [case1][t2]
  - nitpick.6 (`--scope` beside `--invocation`): one invocation is found on the whole box with no span, as `led.invocation` says, so the flag is not a choice there
  - nitpick.7 and nitpick.10 (the casters of the strike, the text, the address, the hash, and the boot matcher): pinned by the snapshots of their callers, as F536 and F510 say
  - nitpick.8: stale. `execMechGetVerb.ts` says `--kind takes a regex, and 'review(' is none` with no word of the engine, and its snapshot has it
  - nitpick.9: the `del --status failed` run ends with exit 0, and the next `get` of the same address is snapped and shows the events gone; the text of a `del` is snapped for the `--exid` del in `roles.triggs.socks.acceptance.test.ts`
  - nitpick.13 (the `.husky` checks): hooks of this repo's own commit, in no package, as F499 says; a fault of one stops the commit where a person reads it
  - nitpick.14 (boot budget acceptance): the two roles and the heavy boot are proved at integration grain (`findsertRepoThisRolesBootGuard.integration.test.ts` [case2], [case5]) and the line at unit grain (`asBootGuardReportLines.test.ts`)
  - nitpick.16 (`execUpgrade` run again in each then): a cost of milliseconds for mocked steps; [case1h] shares its run by `useThen`
  - nitpick.17 (introspect preview names a `mech.yml` it does not write): settled by F497
  - nitpick.20 (`getAllRoleBootSpecsReadable` catches each `Error`): by design, since no fault of a role may stop an init or an enroll (`rule.forbid.blocks-on-enrollment`); the render reads it again and says it
- reachable: yes. a reword of one of these lines may pass a reader unseen
- rational: no. each has a proof at a grain near, or a reason in the code, or is already mended
- relevant: no. none of the thirteen is a variant that a caller meets and that no test reads
- baseless: no. checked the callers and suites named, `execMechGetVerb.ts`, and the snapshot of `invokeSet`
- reckless: no. a case can come with the next change of any one
- orphaned: no. none, each line is read by some test
- **confidence:** 58%. low, since nitpick.3 to .5 are lines that only a piece of text reads at the acceptance grain
- **where:** `src/domain.operations/mech/report/`, `src/contract/cli/`, `.husky/`, `src/domain.operations/upgrade/`
- **verdict:** null
