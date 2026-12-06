# F24 — the clone publishes through a mech sdk call, not a spawn of `rhx roles socks event set`

- **fork.** how the clone process sets an event
  - (a) spawn `rhx roles socks event set --for-clone @:<self>` per event
  - (b) call an sdk export of the same contract, in process
- **taken.** (b). a spawn per event costs a node start on every human turn (the jit path runs ~300ms+, per `bin.dispatcher.pattern`), which defeats `[i010]`'s point. mech `g007` excludes the socket path from its contract, so (b) needs the mech pr to export the set as an sdk op; that is an ask to the mech owner
- **rework.** clean: (a) is the fallback with the same contract, behind one communicator
- **confidence.** 65%: the export does not exist yet
- **where.** `1.vision.yield.md` § dependencies; `a004`
- **verdict.** open · an ask to the mech owner
