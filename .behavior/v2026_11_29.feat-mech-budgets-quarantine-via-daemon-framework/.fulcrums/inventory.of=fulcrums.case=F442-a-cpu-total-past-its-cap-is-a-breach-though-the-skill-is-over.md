---
rework: clean
revoke: two-way
---
# F442: a cpu total past its cap is a breach, though the skill ended before its gate looked

- **the fork:** on a busy box a gate may wake after its skill has ended. the kernel's count says that the skill passed its `time.cpu`. is it a breach still?
- **taken:** yes, for `time.cpu`, since the kernel's count is exact. a total right at the cap is within it
- **weighed:** `time.wall` too. there the gate can't tell its own lateness from the skill's, so it lets such a one be
- **confidence:** 88%
- **where:** `gate/native/src/watch.rs`, `judge`; the invariant i007
- **verdict:**
