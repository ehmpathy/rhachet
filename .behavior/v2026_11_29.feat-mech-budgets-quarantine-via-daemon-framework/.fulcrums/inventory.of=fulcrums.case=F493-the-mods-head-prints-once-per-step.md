---
disputes: ergo-snapshot-visual-blemishes/i001/nitpick.21
rework: clean
revoke: two-way
confidence: 55%
verdict: null
---
# F493: the mods head prints once per step

- **the fork:** in `[case18.2]` of `roles.mods.acceptance.test.ts.snap`, the `🧢 .agent/repo=.mods` head prints twice in one init. a reviewer asks for one tree with both branches.
  (a) join the output of the two steps into one tree; (b) keep one tree per step
- **taken:** (b). the two trees come from two steps of one init, with a blank line between them and a complete tree each. the links step prints the views it rendered (`syncAndReportLinkedRolesAnew.ts` line 35 on, `getRolesLinkedFromFound.ts` line 52 on; both pass `skipped: []` and `unplaced: []` on purpose, since the render after finds the views in step). the boots step prints a mod that no linked role carries (its `unplaced` at `syncAndReportBrainDirBoots.ts` line 99)
- **why not (a):** one tree of both would need the links step to keep its output till the boots step. a link would then tell none of what it wrote if the boots step threw. each step names its own work, as the other pairs of steps of an init do (`✨ 1 role(s) linked` sits between the two trees)
- reachable: yes. each init that renders a mod and meets a stray one
- rational: yes. the head twice reads as two sections, as they are
- relevant: no. the reviewer's fix joins two steps, and a step that fails must still tell what it did
- baseless: no. checked `roles.mods.acceptance.test.ts.snap` [case18.2] (lines 3015 and 3024, a blank line, a full tree each, and `✨ 1 role(s) linked` and `✨ 1 role(s) initialized` between them), and the three source files above
- reckless: no. if one head is wanted, it is a change of the order of the output of the two steps, and a resnap of `roles.mods`, `upgrade.mods`, and `enroll.mods`
- orphaned: no. none, since each step still names its own work
- **one claim of the drafts left out:** they said the snapshot before this change had one tree because main's links step printed none. that was not checked here
- **confidence:** 55%. the reviewer's ask is a fair one for a reader, and our ground is the order of the steps
- **where:** `src/domain.operations/init/roles/link/syncAndReportLinkedRolesAnew.ts`, `src/domain.operations/init/roles/link/getRolesLinkedFromFound.ts`, `src/domain.operations/init/boots/syncAndReportBrainDirBoots.ts`, `blackbox/cli/__snapshots__/roles.mods.acceptance.test.ts.snap`
- **verdict:** null
