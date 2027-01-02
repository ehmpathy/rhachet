# brief: rule.forbid.os-schedulers-in-a-run

- **path**: `briefs/behavior/domain=roles.mech/rule.forbid.os-schedulers-in-a-run.md`
- **teaches**:
  - inside a run, `crontab`, `at`, `batch`, `systemd-run`, `systemctl --user enable|start` are
    refused at the call, with a cron as the fix
  - no key allows it, and `allow.scheduler` is gone: the refusal names a cron as the fix
  - no scan of schedules at boot, stop, or after a run
- **draws from**: invariant i010; assumption a006
- **status**: owed.now
