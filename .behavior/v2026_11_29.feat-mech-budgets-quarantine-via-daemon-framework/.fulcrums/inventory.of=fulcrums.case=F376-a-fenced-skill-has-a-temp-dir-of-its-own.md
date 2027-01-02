---
rework: clean
revoke: two-way
---

# F376: a fenced skill has a temp dir of its own

- **the fork:** a fence denies `/tmp`, and `mktemp`, `sort`, git, and node each write there. (a) deny it, and let each such skill find out. (b) allow `/tmp`, uncounted. (c) point `TMPDIR` into its own dir.
- **taken:** (c): `<its dir>/.temp/<invocation>`, made as it starts and gone as it is over, by its gate or by whoever reaps it. its bytes count.
- **weighed:** (a) breaks most skills for a reason that has naught to do with their budget. (b) is the hole a runaway fills. a program that writes to `/tmp` by name, and never reads `TMPDIR`, is still denied, and is told so by its own error.
- **confidence:** 94%
- **where:** `start.rs`, `reap.rs`; contract 15; `gate.disk`
- **verdict:** null
