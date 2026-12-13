# F36 — a role unlinked by hand is relinked by the next init

## .the fork

on main, `init.hooks` locked: delete a role's symlink by hand, run `init --hooks`, and that role's
hooks leave the settings. the link set was the truth, so a hand unlink was a removal.

S4 makes init the one writer of the record, and the record the truth of which roles are ambient.

- (a) the record wins: the next init relinks a role the record names, so a hand unlink is undone.
  a removal is `rhx init -<role>`, which drops it from the record and unlinks it
- (b) the link set wins: a hand unlink drops the role from the record on the next init. then a
  second writer (the filesystem) edits the record, against S4, and a teammate's partial checkout
  drops roles from the tracked record

## .taken

(a). it is the mirror of F19 (a role linked by hand is recorded by the next init): the next init
converges the links to the record. the old test's scenario became `init -tester`, the removal the
record recognizes; the hooks still leave the settings.

proof: `init.repo-actor-record` [case15] — one package role's symlink deleted by hand, a bare
init, the role linked again and booted, the record unchanged.

## .rework

clean — the relink is one pass in the record converge; (b) would need a second writer path.

## .confidence

80%. derived from S4 and F19; the wisher has not ruled on a hand unlink by name.

## .where

`blackbox/cli/init.hooks.acceptance.test.ts` · the record converge in `invokeInit.ts`.

## .verdict

settled by the director, 2026-12-13: init converges to the record, idempotent; concur. (raised by
the r012 lane, i005.)
