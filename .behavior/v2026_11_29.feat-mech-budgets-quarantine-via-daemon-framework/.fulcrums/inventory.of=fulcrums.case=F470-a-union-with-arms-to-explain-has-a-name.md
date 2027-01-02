---
disputes: arch-opport-decomposition/i004/nitpick.1, arch-opport-decomposition/i004/nitpick.4
rework: clean
revoke: two-way
confidence: 82%
verdict: null
---
# F470: a union with arms to explain has a name

- **the fork:** some fifteen types say what one operation gives back. write each inline, or leave the names?
- **taken:** leave them, as in F446 and F453. a dispute of both
- reachable: yes. the types are there
- rational: no. the claim is that each has one reader. a search for each name over `src/` says otherwise of all but four: `MechQuarantineFound` is read by 8 files, `MechSockReply` by 7, `MechSockPairOpen` by 5, `MechMarkerWritten` and `MechKeeperBoxesOfReach` by 4, `MechKeeperBoxTrace`, `MechKeeperBreach` and `MechKeeperBoxSettled` by 3, `MechBoxOfGone`, `MechBoxOfGoneLeft`, `MechSockRefusedCause` and `DockerContainer` by 2
- relevant: no. the rule forbids a domain object for an input or an output, and a file of its own for one. none of these is either, but for `MechSockReply`, which is the sock's own protocol
- baseless: no. the four that only their own file reads are `MechKeeperBoxMade`, `DockerSocket`, `DockerAnswer` and `ContainersNamed`. each is a union whose arms have a line of their own, and two are named more than once in that file
- orphaned: no. none, since no work is left behind
- **confidence:** 82%. for those four, inline would do as well
- **where:** `src/domain.operations/mech/`
- **verdict:** null
