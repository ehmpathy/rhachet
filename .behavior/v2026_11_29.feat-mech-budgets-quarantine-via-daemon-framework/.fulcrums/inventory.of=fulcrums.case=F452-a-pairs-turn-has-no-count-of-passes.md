---
disputes: arch-hazards-maintenance/i002/nitpick.6
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F452: a pair's turn has no count of passes

- **the fork:** `withMechSockPairTurn` looks again for as long as a peer left word. (a) end after a count of passes; (b) go on till there is no word left
- **taken:** (b), a dispute. why there is no count is now said beside the loop
- reachable: no. a peer leaves one word and ends, so a pass is never for naught: each one runs the events of a peer that came. no code of ours leaves a second word in the same turn
- rational: no. to go on for ever takes a new event within each pass, without end, and `sockRate` caps how many a recipient is given
- relevant: no. a count would break what this is for: the last peer has ended by then, and its event would be left to no one (F234, F307)
- baseless: no. read in `withMechSockPairTurn.ts`, `daoMechSockPairMark`, and its callers; its tests run the peers that come midway
- orphaned: no. none, since no work is left behind
- **confidence:** 90%
- **where:** `src/domain.operations/mech/triggs/socks/withMechSockPairTurn.ts`
- **verdict:** null
