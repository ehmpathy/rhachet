---
rework: clean
revoke: one-way
---
# F007 — the work tree carries edits this route did not make

**fork.** the tree is HEAD = main (0e5d07de) plus uncommitted edits: `declapract-typescript-ehmpathy` 0.50.0 → 0.51.6, role package bumps, new `.husky/check.*` logic, `prepare:rhachet` with `npm run build &&`, a rewritten `pnpm-lock.yaml`, and 190+ deleted review files of another route. either discard them so the tree is clean main, or leave them and stage only this route's paths.

**taken.** leave them; stage only this route's paths (the checkpoint already stages the route dir alone, with `--unstaged ignore`). they are not this route's to discard, and a discard cannot be undone.

**rework, clean.** a human discards them, or they stay out of each commit.

**revoke, one-way.** a discard destroys work no commit has; that is why the route does not do it.

**confidence 80%, why low.** they read like the cancelled declapract upgrade, which the wish names as no base, but no record says who made them. the execution stone edits `.github/workflows/.test.yml` and a skill; neither file is in the foreign diff, so the two do not collide. a test run on this tree would run on the foreign lock, though.

**where.** `git status`; `1.vision.yield.md` § open questions.
