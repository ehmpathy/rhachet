---
rework: clean
revoke: two-way
---

# F475: a full sum may end a second invocation

- **fork**: CI saw a small skill ended beside the big one that filled its repo's ram. the kernel had ended the big one, and its ram was not free yet as
  the small one asked for a little more. (a) have the gate prevent it; (b) say so in `[i005]` and `[g002]`, and keep the test to what is promised
- **taken**: (b)
- **why not (a)**: the kernel makes that choice, before any gate hears of it. to shield a peer, a gate would have to say beforehand which one is the big
  one. a shield for all of them leaves the kernel with no one to end, and then each of them waits
- **what whoever is ended sees**: it is told that it was not at fault, takes no strike, and a retry works. that was so before, and a test has it
- **the test**: its two asserts are as they were. the big one is a single process now, and the small one asks for no ram while it waits, so no one asks for
  more in that moment
- **rework**: clean, since only words and one test moved
- **revoke**: two-way, since a later kernel or gate may promise more
- **confidence**: 88%. the cause is read from the record (the small one had KiB 1820, and the kernel's own count rose), and was not made to happen again here
- **where**: `[i005]`, `[g002]`, `roles.mech.budget.acceptance.test.ts` `case=7`
