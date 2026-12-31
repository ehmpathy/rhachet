# F151 — a keeper's box is shut by a mask on its slice

- **amended by F333**: a `keepers del`, and an init for a gone keeper, shut it the same way

- **fork**: a quarantine must end a kept container and keep it ended, though docker was told `restart: always`. (a) freeze the
  box, then kill; (b) `cgroup.max.descendants = 0` on its node, then kill; (c) `TasksMax=0`; (d) mask the container's own unit;
  (e) mask the box's slice, then stop and kill it
- **taken**: (e)
- **probed**, `rhx mech.keeper.shut.probe`, on systemd 255 and kernel 6.8, a real `--restart always` container each time:

  | way | processes 15 s after | `docker inspect` | `docker start` by hand | starts fresh once open |
  |---|---|---|---|---|
  | (a) freeze | 1, frozen | 🔴 no answer in 10 s | refused | yes |
  | (b) `max.descendants` | 0 | 49 ms | refused | yes |
  | (c) `TasksMax=0` | 2, still at work | 51 ms | starts | — systemd refuses the value |
  | (d) its own unit | 2, still at work | 48 ms | starts | — |
  | (e) its slice | 0 | 57 ms | refused | yes, caps as before |

- **why (e) over (b)**: (b) is a knob on a kernel node. a reboot, or a stop of the slice, drops the node and the knob with it,
  and docker would start the container again while it is quarantined. a mask is a file, so it stays. (b) also writes into a
  node systemd made, which systemd's guide says never to do; (e) is systemd's own verb
- **what follows**: a slice with a unit file can't be masked, so a box is a drop-in alone. a stop drops the kill count, so the
  count is read first
- **not probed**: a true reboot. the trial had the slice stopped and its node gone, which is how a boot finds it
- **rework**: clean — two functions
- **confidence**: 85%
- **where**: F112, F127, F145; the blueprint, contract 14 and codepath e
- **verdict**: best-guessed 2026-12-29, probed
