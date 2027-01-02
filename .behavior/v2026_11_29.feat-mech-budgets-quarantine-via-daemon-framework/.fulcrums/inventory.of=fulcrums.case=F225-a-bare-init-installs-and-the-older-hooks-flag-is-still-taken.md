---
disputes: mech-test-intent/i001/blocker.4, mech-test-intent/i001/blocker.9, mech-test-intent/i001/nitpick.3
confidence: 88%
---
# F225 — a bare init installs, and the older `--hooks` flag is still taken

- **amended by F252**: it links its roles again too, before it installs
- **fork**: today a bare `rhx init` prints how to use it, and installs naught. every consumer's `prepare` calls `rhachet init --keys --hooks --roles …`. what does each do once init installs crons and
  socks too?
  - (a) refuse `--hooks`, with the new flag named, as F59 guessed at 60%: the first `npm install` after the upgrade fails in each such repo
  - (b) `--hooks` means hooks alone: no cron or sock is ever installed by a `prepare`, and each stop asks for an init
  - (c) every init installs what is linked, and `--hooks` is read as that, with one line that says it is no longer needed
- **taken**: (c). a bare one renders boots and mods, syncs hooks, and runs the mech step. with no role linked it prints how to use it, as today. `rhx upgrade` runs the mech step too. what `--prep` writes
  no longer has the flag. `--mechs` beside `--hooks`: the first says which kinds; neither is refused
- **a kind left out** by `--mechs -crons` comes back only by an init that names it. F217 had a bare one undo it, and each install replays one, so a person's choice would be gone by the next `npm install`
- **what a sock left out still owes** reads as for an entry that is gone (F211): `failed`, told, and settled by a `del` or an `--again`
- **the rung**: reuse, of the steps init has. no part is new
- **amends**: F59, its guess on `--hooks`; F217, what undoes `-crons`; demo `case=12` [t5]
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%. the wisher settled that a bare init installs all three (F59). that `--hooks` lives on, and that a bare one leaves a left-out kind alone, are ours
- **where**: blueprint, contract 13, codepath f; usecase 15, 18
- **verdict**: best-guessed 2026-12-30, from a peer review
- relevant: no. every init installs hooks (requirement case 8), so the hook search line on an explicit init is what all inits do, and the hint prints no `--hooks`.
- baseless: no. read `bin/rhx` (it injects no `--hooks`), the `init.hooks` case4 [t0] that still runs `--hooks claude-code`, and [t2] that pins the `--hooks is no longer needed` line.
- reckless: no. a test title or a value is restored by one edit.
- orphaned: no. none, the `--keys` negative on the same case still tells the alias did not expand.
