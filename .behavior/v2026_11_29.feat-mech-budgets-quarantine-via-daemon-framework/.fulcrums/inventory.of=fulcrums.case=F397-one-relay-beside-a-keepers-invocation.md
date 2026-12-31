---
rework: clean
revoke: two-way
---

# F397: one relay beside a keeper's invocation

- **the fork:** the gate is rust with one dependency, and a box needs systemd, strikes, and an engine's api. how does the gate have them?
- **taken:** one child of the gate's own, `mech relay`, per keeper's invocation. it settles, makes and opens the box, stands in for each engine that is here, and prints an answer by lines. it goes on only where an engine is here, and ends with the gate. a sum's slice, asked for by any invocation, is the plain ask `mech slice`.
- **weighed:** three asks, one after another: the box, the engines, what is outside. each would start the program anew, some 70 ms, and a keeper would wait three times.
- **its limit:** where that child is late or fails, the invocation runs in a plain node with its caps, and the box's keys are `unkept` on its record (F205).
- **confidence:** 91%
- **where:** `mech relay` and `mech slice` in `src/contract/cli/invokeMech.ts`; the gate's `boxes.rs`
- **verdict:** null
