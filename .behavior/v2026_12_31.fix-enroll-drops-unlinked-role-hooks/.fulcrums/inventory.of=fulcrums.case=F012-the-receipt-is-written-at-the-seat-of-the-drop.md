---
rework: clean
revoke: two-way
---
# F012 · the drop says its receipt at the seat of the drop

- disputes: arch-hazards-behavior/i002/nitpick.2
- the fork: return the receipt lines to `invokeEnroll`, which writes stderr, or write the line where the drop is made
- taken: write it at the seat. the drop is made inside the settings critical section, in the same call that rewrites the file, and the receipt says what that call did. a return of the lines would thread a new field through each layer between the seat and the entry
- reachable: yes. a write that fails after the receipt leaves a receipt for a change that did not land
- rational: no. the next enroll drops the same entries and says it again, so the file converges and the human reads one more receipt, never a false end result
- relevant: no. the rule of injection guards a dependency a test must swap; the receipt is stderr text pinned by the acceptance snapshot, and a swap is never owed
- rework: clean, a field through four returns
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
