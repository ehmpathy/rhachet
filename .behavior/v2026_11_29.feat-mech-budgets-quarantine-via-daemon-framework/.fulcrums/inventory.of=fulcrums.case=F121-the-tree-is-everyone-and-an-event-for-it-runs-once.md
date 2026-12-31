# F121 — the tree is everyone, and an event for it runs once

## .the fork

the os binds one socket per stream, for clones too (S157). an entry is registered for the tree or for one clone, and the
tree's registration is everyone's. left open: how many times an event for everyone runs.

- **(a)** once, for the tree. a run that wants each clone told sets one event per clone
- **(b)** once for the tree, and once more for each live clone whose actor reads the stream

## .taken, and why

**(a).** an event with no `--for-clone` is for everyone, and runs each matched entry of the tree once.

- most clones are bare enrolls, so they carry the repo actor's own roles. under (b), one github review with ten clones
  live would run one skill eleven times, for the same work
- no case in the vision needs (b). a skill that wants it has it in one loop, and picks the clones itself
- (b) can be added later as a flag on the set. to take it away later would break callers

the rest of the design follows:

- **a clone's event** is set with `--for-clone @:<clone>`. it runs that clone's entries, for that clone alone
- **the woken run checks first**: the clone is LIVE, and its actor has an entry on the stream. if not, the set is refused,
  exit 2, and names the clones that could take it
- **one ledger per stream, per tree.** each event names whom it is for. an `exid` is one per recipient, so one text may go to
  two clones under one id
- **one run at a time per entry and per recipient**, so a slow run for one clone never delays the next clone's
- **the rate limit** counts per recipient too, so a flood at one clone never shuts out the tree

the cost: each event for a clone starts one short `rhx` run, where the clone's own process took it before. and a box with no
systemd user manager loses clone socks too: skipped and named, never blocked.

## .rework

clean: (b) would be one more value on the set

## .confidence

one os socket: ruled. (a) over (b): 70%, since the wisher's words allow both. the rest: 85%

## .where

`[i005]`, `[i006]`, `[i011]`, `[i012]`, `[i018]`, `[i019]`, `a003`, `g007`, `case=14`, `case=15`, `case=17`, `case=18`, F42, F43,
F47, F110, `appendix/settled.docs-pass.md` .27
