# S134 — show the full ladder: a watch as a keep, then a cron, then a sock

## .said

2026-12-29, on a plan to rewrite each demo that shows `git.pull.watch` as a keep:

> why not just keep the old keep demos and also show cron demos and sock demos? show the full ladder;

and on a plan to stop the ban on a cron that checks an upstream, since `git.pull.watch` moves to a cron first:

> it still is a forbidden poller. but mvp tension may guide some folks to start simpler even when they know it's
> forbidden.

## .settled

- the keep demos stay
- one watch is shown on every rung: a keep, a cron, a sock
- the cron that checks an upstream stays a poller, and stays forbidden. an mvp may still start there, by choice, with
  the sock as the way out

## .landed

| what | where |
|---|---|
| the ladder, whole | `case=14` |
| the ban, and the mvp that starts there anyway | `rule.forbid.mech.pollers`, `.the ladder` |
