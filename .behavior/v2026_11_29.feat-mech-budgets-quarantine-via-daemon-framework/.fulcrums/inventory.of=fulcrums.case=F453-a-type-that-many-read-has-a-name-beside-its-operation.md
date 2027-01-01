---
disputes: arch-hazards-behavior/i002/blocker.2, arch-hazards-behavior/i002/nitpick.3
rework: clean
revoke: two-way
confidence: 85%
verdict: null
---
# F453: a type that many read has a name, beside the operation that makes it

- **the fork:** some operations export an interface of what they give back. (a) write each one inline; (b) keep the name where more than one file reads it
- **taken:** (b), a dispute
- reachable: yes. the types are there
- rational: no. the harm of a named type is one that only its own operation reads, kept in step by hand. nearly all of these are read by two files or more: `MechNoticeLook` by some 20, `MechQuarantineFound` by 7, `MechSockPairOpen` by 4, `MechCure` by 3. inline, each reader would write the same shape again
- relevant: no. the rule forbids a domain object for an input or an output, and none of these is a class of one
- baseless: no. a search for each name over `src/` gave those counts. one, `MechKeeperBoxMade`, is read by its own file alone, twice: a union whose two arms are each described
- orphaned: no. none, since no work is left behind
- **of nitpick.3, `execMechWords`:** it is three calls in order: read what there is to say, join it, save what was told. each has an operation of its own, so the duty of this one is that order
- **confidence:** 85%. for `MechKeeperBoxMade` alone, inline would do as well
- **where:** `src/domain.operations/mech/`
- **verdict:** null
