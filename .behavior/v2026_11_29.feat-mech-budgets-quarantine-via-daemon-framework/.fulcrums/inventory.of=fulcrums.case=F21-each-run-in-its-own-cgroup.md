# F21 — each run lives in its own cgroup v2 node

- **fork**: how a run is watched. (a) a bash loop that samples `/proc` (F6); (b) a cgroup per run,
  nested repo → role → mech → run, under the user's delegated `user@<uid>.service`
- **taken**: (b), ruled by the wisher (2026-11-30). the probe, two runs on the commander's box:

  | measure | 50 runs | 200 runs |
  |---|---|---|
  | cgroup per run, added wall | +5.0 ms | +6.5 ms |
  | bash watcher, one sample, added wall | +75 ms | +95 ms |
  | one `/proc` scan (~2,250 processes) | 79 ms | 97 ms |
  | `memory.max` 64 MiB | exit 137, oom_kill 1 | same |
  | `pids.max` 5 | fork refused | same |
  | a `setsid` child | left in the cgroup, ended by `cgroup.kill` | same |
  | `cpu.max` 0.5 core | 541 ms cpu in 1 s, throttled | 531 ms |

  the bash watcher scans every process each sample: 5 samples a second spend ~0.4 cores per
  watched run. F6 is retired
- **what the hierarchy gives**: a limit on a role's node caps the sum of its runs, so `mech.all`
  is the kernel's sum (F19's live dir retires); the repo's node clamps every role (F20)
- **residuals**: a process may write itself into another cgroup of the same user (`a006`, out of
  scope as evasion; a namespace to seal it needs root, probed 2026-11-30); a scheduled job leaves no
  process, so the scheduler's stand-in refuses it at the call (`a006`)
- **rework**: clean in the vision; the blueprint owns the cgroup layout
- **confidence**: 85% — measured; `cgroup.max.descendants` for `proc.live` is not yet probed
- **where**: yield `.how it works`; F6, F19
- **verdict**: cgroups ruled by the wisher (2026-11-30)
