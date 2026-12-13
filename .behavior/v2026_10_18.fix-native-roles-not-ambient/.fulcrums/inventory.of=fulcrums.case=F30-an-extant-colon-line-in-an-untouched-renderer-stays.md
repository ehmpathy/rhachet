# F30 — an extant colon line in an untouched renderer stays

## .the fork

the repo-rules review flagged `└─ hash=deadbeef: +3` in the hook apply tree under
`rule.forbid.colons-in-stdout`. the renderer (`asEnrolledActorHookSyncRow`) is unchanged against
`origin/main`; the line moved only because a `repo=ambient` line now follows it.

- (a) leave it; the rule exempts an extant colon line a change did not otherwise touch
- (b) reshape the renderer in this pr

## .taken

(a). the rule forbids a sweep and exempts this exact case. the renderer serves every init report, so a
repair moves snapshots in suites this wish never touches.

## .rework

clean — one renderer and its snapshots, in a pass of its own.

## .confidence

85%. a reviewer may read "the line moved" as "the change touched it".

## .where

`asEnrolledActorHookSyncRow` and `asEnrolledActorsHookSyncLines`.

## .verdict

open.
