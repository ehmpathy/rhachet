---
rework: clean
revoke: two-way
---

# F403: a sock as built

- **the fork**: contract 12 leaves many small answers of a sock open
- **taken, of a wake**:
  - each pair of a trigg and a recipient is walked by one generator, with its next batch picked apart from it. so `asMechSockPairNext` has no file
  - a batch that fails whole is split. a split where each single fails, one of them at its last try, ends the pair for that wake, since the fault is then the skill's
  - a wake looks once more before it ends, three idle looks in succession at most
  - a clone whose actor lacks the role reads `unseen`, never `trigg-gone`
- **taken, of the wire**:
  - an event for a clone is sent as `for <serial> {json}`, by its full serial, and a skill reads it in `RHACHET_SOCK_FOR`
  - line breaks inside an event's json are sent as spaces, and the sender checks the line before it sends
  - a sender waits 10 s for a sock that is declared and not installed yet
- **taken, of what is kept**:
  - only bytes that are owed count toward `sock-full`. a failed event is no one's queue
  - the sweep by age runs with the first event of a minute
  - a sync asks only the socks that owe an event, and an exit asks for no more tries (F128)
- **taken, of the verbs**:
  - `get` lists the latest 20 by last write, with counts per recipient. `--status failed` narrows it
  - `--again` of an event that is owed or served exits 2. `del` of a served one exits 0, since naught is left to tell
  - `--again --exid` takes a drop back
  - a lifted quarantine asks each installed sock that owes an event to that skill, in each worktree it reached
- **weighed**: a line per trigg below each event at all times. with one trigg, the usual case, it doubled the readout
- **its limit**: a lift asks a sock even where it was for a clone that owes naught there. one more wake, with no invocation
- **confidence**: 86%
- **where**: `src/domain.operations/mech/triggs/socks/`, `src/contract/cli/execMechSock*Verb.ts`
- **verdict**: null
