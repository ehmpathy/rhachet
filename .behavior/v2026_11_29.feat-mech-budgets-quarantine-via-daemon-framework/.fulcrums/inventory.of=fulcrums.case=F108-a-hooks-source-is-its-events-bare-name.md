# F108 — a hook's source is its event's address, `hook://brain.onStop`

- **fork**: how a hook says which event it waits on. (a) the event's bare name, `'onStop'`; (b) an object,
  `{ brain: 'onStop' }`; (c) an address, `'hook://onStop'`; (d) an address that says whose event it is,
  `'hook://brain.onStop'`
- **taken**: (d), proposed by the wisher (S144, S146), over (a), which S136 had approved. a cron and a sock are named by
  a uri, and a hook is their peer (`[i002]`). a stream's name says whose events they are, `github.events` and never
  `events` (F110), and so does a hook's. it reads as today's `hooks.onBrain.onStop` does
- **the address alone, not a command**: a cron's and a sock's `source` is a command that prints what the skill reads.
  a brain event exists only as it fires, so no command could print it later (`rule.require.literal-commands-in-declarations`
  applies where a command yields it)
- **a repo event, once built, fits**: `hook://repo.onCommit`. to settle before then
  - a git hook fires for a human's commit too, not a clone's alone
  - git skips it on `--no-verify`, so ci must run the same skill
  - worktrees of one clone share a hooks dir, and a repo may have its own already (`.husky/`)
- **a lint that is cancelled or quarantined** is skipped today, as a plain hook is, and only a guard denies. a
  skipped lint must say so, or its silence reads as a pass
- **a claim judged by a brain** costs tokens, which no budget key caps
- **rework**: clean
- **confidence**: 95% for the address; 70% that a repo event waits for a later pr
- **where**: `RoleTrigg`; the hook catalog; `g001`; `[i002]`
- **verdict**: ruled 2026-12-29 (S136, S144, S146); a repo event open (S130)
