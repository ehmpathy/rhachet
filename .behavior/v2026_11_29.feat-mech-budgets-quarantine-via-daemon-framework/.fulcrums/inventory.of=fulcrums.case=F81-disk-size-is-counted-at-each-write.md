# F81 — `iron.disk.size` is counted at each write

- **amended by F323**: a write to a file the run was handed open, as its stdout, isn't counted
- **amended by F321**: a role's or a repo's count is the total of its skills that have a disk key. past a sum a run is ended unstruck; past its own cap, struck
- **fork**: no kernel file caps the bytes in a dir without root. which enforcer keeps
  `iron.disk.size`, with no root (`[i001]`) and no timer (S106)?
- **best guess**: a write counter. the kernel offers each write call of the run to a small helper
  before it lands (seccomp user notification). the helper spends the call's length from what is left;
  when that runs out it scans the dir once, and if the write still does not fit, refuses it with the
  plain "no space left on device". a run that never writes costs naught, and a scan is paid for by the
  bytes that caused it
  - the same ~20 kB helper as landlock (F80), one process per run, gone at the run's exit
  - a file counts by its length, so a sparse file or an mmap cannot grow unseen
  - `TMPDIR` sits inside the mech's dir, so temp files count too
  - the first refused write is the breach: the run is cancelled and struck, as `iron.ram.size` is
  - a run that starts with its dir already full may still start, read, and clean up; its first write
    that does not fit is the breach
- **the probe** (`rhx mech.disk.size.probe`, the commander's box, 2026-12-28; cap 64 MiB, each act
  attempts 200 MiB):

  | act | result |
  |---|---|
  | `dd`, `cp`, `cat`, node appends and streams, 100 files, a detached child | refused at the cap |
  | a sparse file, `fallocate`, mmap, a file deleted while open | refused at the cap |
  | 8 processes that write 1 MiB at once | 3 MiB past the cap |
  | 500 MiB written, 10 MiB kept; `git commit`, sqlite wal, `sed -i`, `jq` and a move | pass |
  | cost per write to a file | ~9 µs |
  | cost per write to a pipe | ~18 to 39 µs |
  | a shallow clone of this repo | 2.2 s → 3.0 s |

- **one count per dir, not per run**: `proc.width` lets several runs of a mech share its dir, and
  `mech.all` sums a role's mechs. a count of each run's own would let four runs take four caps, so
  live runs share one count per dir, per role, and per repo. not probed yet: the probe ran one
- **limits**: past the cap by at most one write per process that writes at once; to be closed or bounded
  at the blueprint. files are counted, bare inodes are not. x86-64 probed, arm64 not
- **who pays**: only a mech that declares `iron.disk.size`
- **passed over**:

  | option | why |
  |---|---|
  | a timer that scans | ruled out (S106) |
  | a project quota | needs root |
  | a capped writer behind a pipe | a hard cap for a log; it cannot serve a tool that opens its own files (git, sqlite, `jq > tmp`); the counter replaces it (S107) |
  | a fuse mount (an image, or our own) | also a hard cap; a daemon and a mount per run, a stale mount after a crash, absent in docker |
  | sandlock's `max_disk` | counts at open only, so one open file writes on unbounded; names linux 6.12 as its floor |
  | a limit per file × a fixed set of files | breaks each tool that makes a temp file |
  | inotify, then cancel | after the fact; misses mmap |

- **rework**: clean — the enforcer of one key
- **confidence**: 85% — probed here; the helper is ours to maintain, and arm64 is unproven
- **where**: `.temp/ds-*/findings.md` (the research); `1.vision.domain.subdomain=budget.key.md`;
  `1.vision.yield.md` q31
- **verdict**: ruled 2026-12-28 — no root, no timer (S106); the counter, in place of a pipe (S107)
