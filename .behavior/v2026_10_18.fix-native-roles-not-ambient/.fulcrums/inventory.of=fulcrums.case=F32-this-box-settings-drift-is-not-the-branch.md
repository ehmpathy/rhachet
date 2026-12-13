# F32 — this box's `settings.of.repo.json` drift is not the branch's

## .the fork

the behavior review saw an unstaged diff to the tracked repo actor `settings.of.repo.json` in this
worktree (a reorder, and one deny rule gone) and asked whether the always-on hook sync (F10) churns a
tracked file on each teammate's install.

- (a) the diff is this box's: a half-run init from another tree left it, and it stays out of the pr
- (b) the hook sync output varies by host, and each install dirties the file

## .taken

(a). the hook sync writes from the installed role packages, and the lockfile pins their versions, so
two boxes on one lockfile write the same file. the diff here traces to an init run in a separate tree
on this box, which the human ruled stays out of this pr: no stash, no revert, no commit of it.

## .rework

clean — a test that two syncs over one lockfile write the same bytes.

## .confidence

75%. no test pins byte-for-byte equality of the sync across two hosts.

## .where

`.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json`.

## .verdict

open.
