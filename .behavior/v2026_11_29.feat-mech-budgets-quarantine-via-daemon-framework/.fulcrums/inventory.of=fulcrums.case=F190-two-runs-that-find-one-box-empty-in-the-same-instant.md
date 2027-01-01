---
disputes: enroll-blueprint-arch-defects/i003/nitpick.2
confidence: 85%
verdict: it stands, ruled by the shepherd of the plan (S196)
---

# F190 — two runs that find one box empty in the same instant

- **fork**: a box is empty from the moment a run has written its line until its first process is in. a second run in that gap writes the line again, with
  its own trigg. (a) read a live run of that skill as "not empty"; (b) as it is
- **taken**: (b), a dispute
- reachable: yes, where two **different** triggs start one keeper within some ms, the time one gate takes from its lock to its `clone3`
- rational: no. two clones that boot at once start it by one trigg, the same boot hook, so the line reads the same. it takes a hook and a call, or a cron, in the
  same few ms, and then a kill later on; no case of it is known
- relevant: yes, to "on the trigg that started what broke it" (usecase 13). and in this case both did start it
- baseless: no. read in codepaths a and e, and measured: a gate's start is some 3 ms (`rhx mech.gate.probe`)
- reckless: no. the harm is a strike on the other of two triggs that both ran it, and a `del` lifts it
- orphaned: no. none: no rule misled the reviewer
- **why not just repair it**: (a) needs the run's name on the line, or else two that see each other alive both leave the line as it was. that is a part
  added for a case that no one has met
- **revoke**: two-way
- **where**: blueprint, contracts 14 and 19
