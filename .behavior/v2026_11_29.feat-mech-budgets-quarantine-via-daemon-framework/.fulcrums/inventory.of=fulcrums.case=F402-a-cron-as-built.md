---
rework: clean
revoke: two-way
---

# F402: a cron as built

- **the fork**: contract 12 leaves a few small answers of a tick open
- **taken**:
  - a tick that was lost to a crash is run by the next wake, marked as late. no wake is made for it alone
  - while one invocation is alive, `missed` counts every tick since the last one that was met
  - a wake exits 0 whatever its skill's exit. the ledger has the outcome, and systemd's own log stays quiet
  - a readout of a cron tells its next tick only where its timer is installed. where none is, it says so, and that `rhx init` installs it
- **weighed**: a unit that fails as its skill fails. `systemctl --failed` would list it, but systemd then counts restarts and may stop the timer
- **its limit**: a lost last tick of a weekly cron waits a week
- **confidence**: 88%
- **where**: `src/domain.operations/mech/triggs/crons/`
- **verdict**: null
