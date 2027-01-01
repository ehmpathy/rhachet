# i001 — no mech needs root

## .statement

naught in the mech framework needs root, at any time: not to install, not to set up a box once, not to start an invocation, not
to keep a limit. a limit this box cannot keep without root is warned about, never refused, and no trigg is skipped for it: the skill runs, its other limits
bind, and the record and the stop name the limit that is not kept.

## .baseline

- a fresh ubuntu box, a user with no sudo: `rhx init` installs each hook, cron, and sock, and each limit this box can keep
  is kept
- a disk key on a kernel too old for it: the skill runs without that one limit, and the stop names it

## .boundary cases

- a kernel control the user manager does not delegate (`io`): warned about, with no fix by a root drop-in
- a box where a person has delegated `io` on their own: the control may be used; it is never asked for
- a tool absent from a stock box: rhachet ships it, or does without; never `apt install`
- a setuid tool a stock box already ships: allowed, since no one is asked for root

## .break paths

- a doc or an error that says `sudo` · a limit that is not kept, with no word of it

## .demo

owed: a limit this box cannot keep, named in the record and at the stop, while the skill runs
