---
disputes: mech-test-intent/i001/blocker.1
confidence: 91%
---
# F244 — one reader for an `invoke`, and no shell behind it

- **amended 2026-12-30, by a peer review**: an `--attempts` is refused, as `rhx` itself refuses it, and a test has each flag of `invokeRun` read, refused, or `--help`
- **amended by F246**: the `rhx` in a wider shell line runs as that hook, and says how it was stopped in a file. no line of its output is matched
- **amended 2026-12-30, by a peer review**: the target is read by `asRunTargetFromArgs`, the one `rhx` itself uses, moved to `domain.operations/invoke/`. an empty last arg is kept through the manifest
- **fork**: today's hook compile gives up on an `rhx` call that has a quote in it, or a `--repo` or `--role` after the skill's name. such a hook runs as a plain shell line, with no gate, and the `rhx` inside it starts one as a direct call: its own
  budget is ignored, a burst strikes it, and its quarantine reads as the guard's own no. and naught says how a cron or a sock splits its call
  - (a) hand each `invoke` to a shell: the skill, and so the gate, is known only once the shell has run
  - (b) one reader, for all of them
- **taken**: (b), `asCallOfInvoke`: a call in, and its skill, repo, role, and args out, or why it can't be read
  - it reads plain words, `'…'`, and `"…"`. a `$`, a backtick, a pipe, `&&`, a redirect, or a glob outside quotes is no call of a skill: `[i015]` says so already
  - `--repo` and `--role` are read wherever they stand, as `rhx` reads them. one case list is run through both, the reader and the real `rhx`
  - the parser, the compile, the hook compile, both wakes, and the release gate use it. no shell starts a skill for a trigg, so what a person reads in the entry is what the skill gets
  - an entry under `triggs` that can't be read is a fault with its line, `skipped`, and the release gate refuses it
- **a hook of the old form** is read by it too, so a quote or a `--repo` no longer costs it its gate. one that is a wider shell line stays as it is today, and the `rhx` in it is a call. the dispatcher then reads how that call ended from its words, not
  from its exit: each refusal and each cancel of ours names `skill = skill://…`. so a guard that was cancelled denies, one that is quarantined has `mech cures` asked, and an init's readout names the hook with what to change
  - none is known: of the 27 hooks this repo has today, three are such shell lines, and none of them calls a skill
- **the rung**: reuse, of the reader inside `getOneHookDispatchRuleOfBrainHook.ts`, lifted out and taught quotes
- **amends**: F138, F207, F231
- **rework**: clean · **revoke**: two-way
- **confidence**: 91%
- **where**: blueprint, contracts 5 and 20, codepaths b, d, and g; `[i015]`; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
- relevant: no. the old intent stays: `--role=other` (no such file) and `--attempts 3` (a flag rhx refuses for a skill) are `foreign` still, and one reader now serves both.
- baseless: no. read `asRunTargetFromArgs`, the one reader that `rhx` itself uses, and the `foreign` cases that stand beside the new ones in the test.
- reckless: no. a test case is undone by one edit, if this turns out wrong.
- orphaned: no. none, the case that protects (`foreign`) is asserted beside it.
