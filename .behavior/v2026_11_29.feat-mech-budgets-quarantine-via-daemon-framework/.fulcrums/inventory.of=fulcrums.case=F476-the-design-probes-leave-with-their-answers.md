---
rework: clean
revoke: two-way
---

# F476: the design probes leave with their answers

- **fork**: the walk by hand was asked to be a test, and a probe of what should be a test is forbidden now. this pull had 45 more files of
  probes, each written once to settle a design. (a) let them stay as they are; (b) make each a test; (c) take them out, and test what we lean on
- **taken**: (c). the walk is `blackbox/cli/roles.mech.walks.acceptance.test.ts`, each command beside every word of its answer. the rest are out
- **why not (a)**: each was merged as proof, and can't be red
- **why not (b)**: most asked which of some ways works, before there was code. the way that was taken has tests on the real kernel, systemd, and
  docker, so a second test of the same would prove no more
- **what the check found**: each fact was looked up among the tests. one had none: that the disk cap refuses a write by `cp`, by a file with a hole, by
  `fallocate`, by node, by many files, and by a child in a session of its own. `gate.disk.integration.test.ts` has each of them now, and git and
  `sed -i` below the cap. all passed at the first run
- **what stays measured by hand**: three facts of others, each with its date and version in its assumption: how many lines journald drops (`a012`), that a
  process may be moved out by one write (`a006`), and a write by mmap (`a004`)
- **what stays as it is**: probes that main had before this pull, and `mech.gate.build`, which builds
- **rework**: clean. the files stood last at `69efa564`, where each `rhx mech.*.probe` that this route's own papers cite can be read
- **revoke**: two-way
- **confidence**: 90%. the order walk of a sock's wakes (`mech.sock.rounds`) tried every order within its size, and its tests
  (`execMechSockWake.integration.test.ts`) try some of them. a change of who wakes whom would want that walk back, as a test
- **where**: `rule.forbid.probes-for-what-should-be-tests`, `S197`
