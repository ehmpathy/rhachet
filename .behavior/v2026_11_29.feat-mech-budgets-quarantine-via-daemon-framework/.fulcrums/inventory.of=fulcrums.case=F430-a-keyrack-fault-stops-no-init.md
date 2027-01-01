---
disputes: mech-test-intent/i001/blocker.4
rework: clean
revoke: two-way
---

# F430: a fault of `--keys` stops no init

- **the fork**: `rhx init --keys --roles …` in a repo with no org exited 2, ahead of the boots, the hooks, and the units. that line is what a `prepare` runs at each install, and what `rhx init <role>` stands for
- **taken**: the keyrack manifest is a step like the links, the boots, and the hooks. it is told on stderr with its fix, the rest goes on, exit 0, and a stop tells of it till an init is clean (`[i020]`)
- **weighed**: exit 2 as before, since `--keys` was asked for by name. but whoever would mend it is enrolled by that same line
- **its limit**: a caller that reads the exit code alone won't see that there is no keyrack manifest. `rhx keyrack` says so at its first use
- **confidence**: 85%, since no one asked for this flag's exit code by name
- **where**: `initAndReportKeyrackOfRepo` in `src/contract/cli/invokeInit.ts`
- **verdict**: null
