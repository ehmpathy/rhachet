---
rework: clean
revoke: two-way
---
# F327 — whose ram cap was met is asked of the kernel, and one leak is one breach

- **amended by i035**: `oom` rose in the box's count with all below it, and not in its own: a cap inside the box was met, which only a container's own can be, since a called skill's node is beside the box. no strike, no record, no word. and what `systemd-oomd` ends in a box raises no count, so no one is told: a declared limit (`a010`)
- **fork 1**: the kernel ends a process of a run, and the run is not past its own cap. whose was it?
  - (a) a sum's, as what is left: then a host with no ram left is blamed on a role's sum, and an event that uses the host up reads as cut by its peers, spends no try, and runs again at each wake
  - (b) ask each node, from the run up: `oom` in its own `memory.events.local` counts how often it was at its own cap, and a breach below it isn't in there
- **taken**: (b). the first node whose count rose is the one. none rose: the host's, or a cap above all of ours. we end naught there, the run ends as its own process does, and its record says `why: host-kill`. for an event that is a bad exit as any, so it is `failed` at its third try. a keeper's box: `event: ended`, unstruck, told
- **fork 2**: one leak ends three workers of a kept server. how many strikes?
  - (a) one per process: a keeper is shut at its first leak
  - (b) as many as `oom` rose by: that count rose by 1 to 50 for one breach, probed
  - (c) one per breach: a line of the journal and each one less than a minute after it are one, and with no lines, one per read
- **taken**: (c), `boxBreachSpan: 'PT1M'`. where the box's own count rose and a sum's too, one strike for that read, since no count says which was which
- **not taken: `memory.oom.group` on the box**, by which the kernel would end the box whole, so one breach would be one kill. systemd puts that flag back to 0 on a slice at each `daemon-reload`, probed
- **probed**, `rhx mech.box.whose-kill.probe`, 2026-12-30: the box's cap raises the box's count alone; a sum's raises the sum's alone; a cap above both raises neither, though the box's `oom_kill` rises
- **the rung**: reuse, of counts the kernel has. what goes is the comparison of a count of lines with a count of kills
- **what it costs**: two more figures in the box's line, two words for `why`, and one span
- **its limit**: a role's sum that a peer met while a run was alive, and then a kill by the host, reads as `role-spent`
- **amends**: F132, F170, F197, F206, F325
- **confidence**: 92%. a server that is brought back and leaks again every few seconds strikes once a minute, so it is shut within three; two leaks inside a minute are one
- **where**: blueprint, contracts 8, 9, 14, 18, codepaths a and e; `[i008]`, `[i013]`, `g005`
- **verdict**: null
