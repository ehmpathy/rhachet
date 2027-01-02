---
rework: clean
revoke: two-way
---
# F019 · the drop is cut at the seat of the design, and the asks beyond it wait

- disputes: enroll-impl-arch-defects/i004/nitpick.2, nitpick.4, nitpick.5; enroll-impl-behavior-intent/i004/nitpick.3
- the fork: read the linked roles once and pass them, derive one parse for the token and the verdict, make the tracked file a derived output, or keep the seat as F002 ruled it
- taken: keep the seat. F002 ruled that the drop rides the whole write the enroll already makes to the tracked file, and the reviewer says the same. each ask here is a refactor of that seat:
  - the links are read per drop, inside the one lock of the enroll, so the two reads see one tree
  - the token and the verdict come from the one predicate `isHookAuthorOfEnrolledRoles` and the one transformer `asRoleTokenOfHookAuthor`, and a test pins the null
  - a derived file for the repo actor is the larger design, for its own pull
- reachable: yes. a tree that links fewer roles writes a file that lacks hooks of the others
- rational: no. the next init writes the hooks of the linked roles back, and git keeps the rest
- relevant: no. the wish asks for the drop and the receipt, and a derived file is not in it
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
