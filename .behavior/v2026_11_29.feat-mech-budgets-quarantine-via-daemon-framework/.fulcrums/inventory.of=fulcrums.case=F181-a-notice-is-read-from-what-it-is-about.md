# F181 — a notice is read from what it is about

- **amended by F255**: read at each stop; what a turn was told already is in one small file per clone, so a later stop tells only what is new
- **amended by F217, F218, F219, F224**: four more kinds, each read from its own source as well

- **fork**: one file of notices that settlers, inits, stops, and verbs all write again. (a) give it a lock, a shape, and who was told; (b) take it away
- **taken**: (b). a boot and a stop read each kind from its own source: the markers, the faults in the flat file, the failed events, the boxes, the
  user manager. four facts have no source of their own, and each is a small file, named by what it is about:

  | fact | it goes when |
  |---|---|
  | an init's mech step failed in our own code | an init runs clean |
  | a clone's run had no limits, or lacked one | that clone is told; the next such run writes it again |
  | a strike or a record was lost | the first clone here to boot or stop is told |
  | a container is up outside its keeper's box | a run of that keeper finds none |

- **the rung**: eliminate. two that write one fact write the same file, whole, so there is no lock, and no list of who was told
- **what it changes**: a lost record is told to one clone, no longer to each. it is a full disk's, and one is enough to act on it. and `mech notices`
  runs at each boot, some 40 ms beside the other hooks, since no file says there is naught to tell
- **amends**: F140, "where notices may exist"
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, contracts 7, 12, 16, and codepaths b, c, f; `[i009]`
- **verdict**: best-guessed 2026-12-30, from a peer review
