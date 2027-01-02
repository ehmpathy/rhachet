---
from: self
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# a keeper may take a disk limit

a keeper is a skill that leaves a process up on purpose. it takes every budget key but `iron.disk.size` and `iron.disk.rate`. those two are
refused for it, by name, and it runs under its others. found on route `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.

- hazardous: no. a keeper with such a key is told that it isn't kept, so no one believes in a limit that isn't there
- pointless: no. a server that logs without end is a plain case, and naught else stops it
- bothersome: no. a log can be rotated by the server itself, or cleared by a cron, till then

**where**: `src/domain.operations/mech/`, the gate's `disk.c`, and the fault in `asMechBudgetLayersCoherent.ts`

**why it is not done here**: the kernel asks a process of ours before each write, and that process must outlive the run for as long as the
server does. every other limit is the kernel's own, with no process of ours beside it. that one part brought most of the later faults of the design

**the shape of the repair**, as it was worked out:

- the fence and the write counter go on as the run starts, since neither can be put on what is up already. so a box filled before its skill had
  the key is `unkept`, and named, till it is filled anew. its line has to say whether it was filled with a fence
- as the run ends, a fork of the gate goes on as the counter, in `rhachet.gates/`, in a session of its own. it keeps the run's file and the
  lock on it, so whether it is alive is asked as of any gate
- a write that doesn't fit: it is refused, one line in that file says so, and the whole box is ended. the next gate or init strikes the keeper
  once, by the box's id and when it was filled, or strikes no one where the cap was a sum's
- the lock is free, the name is there, and no such line: the counter was killed, and each write of the server now fails. the box is ended,
  unstruck, and told of
- the box's two caps are beside its dir's count, so a cap raised or lowered binds what is up
- a container's writes are docker's, and no counter of ours sees them: that key is `unkept` for one
- `cost` and `statistics` need a disk figure of a box, read from that count
- the tests: a server that logs without end after its run is over; its cap raised and lowered as it is up; the counter ended by `kill -9`,
  between two runs and amid one; two counters that refuse at once; a ctrl-c on whoever called the keeper
