# S17 — a declared keep, with a why, ejects a mech from the framework

## .said

yes, - Declared keeps: a mech declares in mech.yml that it keeps a process (proc.kept: true). When its run exits, any process still alive stays in a kept node under the mech's budget. , yes and loudly plz, - Undeclared orphans: they're still killed and struck, the same as now., yes, - Budget for a kept process: only the kernel caps apply — pute.cores, pute.ram, proc.pids. A breach kills the node and strikes the mech, and three strikes quarantine it as usual. , sweeeeeet! - Duplicates: kept nodes count against proc.live, which caps duplicates. The incident's four git.pull.watch daemons become a refusal at the second one.;; fair trade;

we should always nudge them to explain why they didnt use the framework too btw, since it means they lose best practices. that way they get pushed to our format. and maybe actually we can hard require it if they dont explicitly explain why they ejected from the framework, to get clones to be nudged towards it. e.g., with the # rhachet.daemonframe.off --why xyz pragma ? and fail them otherwise? (again, only if this repo authors those, knawmean?)

## .settled

the daemon framework is the recommended path, no longer the only one. a mech may keep a process
past its run, if it declares so with a why: the why is required, and a keep without one is refused.
a kept process stays in a kept node, under the kernel caps only (`pute.cores`, `pute.ram`,
`proc.pids`), counted against `proc.live`; a breach kills the node and strikes the mech. every keep
is shown loudly, with its why and what it gives up versus the framework. an undeclared orphan is
killed and struck as before. the refusal of a keep without a why binds only mechs this repo
authors (F27).

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | point 4; the `mech.yml` example; `.what escapes`; `.rollout`; q26 |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills.keepers/inventory.of=invariant.case=i010-naught-an-invocation-starts-outlives-it-unless-its-skill-is-a-keeper.md` | statement and boundary cases |
| `1.vision.experience.case=7.…` | the fix names a `cron:` mech or a declared keep |
| `.fulcrums/` | F12, F27 |
