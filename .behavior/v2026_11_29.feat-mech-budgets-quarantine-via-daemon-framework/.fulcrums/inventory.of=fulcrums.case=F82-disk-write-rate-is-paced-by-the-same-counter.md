# F82 — disk write rate is paced by the same counter

- **amended by F321**: a rate alone fences the run too, since no counter goes on without a fence
- **fork**: the kernel's own cap (`io.max`) needs the `io` controller, which ubuntu does not delegate,
  and rhachet never asks for root (`[i001]`). the wisher: support it if a way exists, else refuse at
  `rhx init` with a note that support is intended (S106)
- **best guess**: support the write half. the counter of F81 already sees each write before it lands,
  so it delays its answer until the bytes are due. probed at 50 MiB/s
  (`rhx mech.disk.size.probe`, 2026-12-28): 49 MiB/s in 1 MiB writes, 48 in 64 KiB writes, 48 over 4
  processes at once. the run sleeps, so a delay costs no cpu
- **writes only, by sense**: a disk rate is about writes; no read key is planned. to see reads would tax
  every read call besides, and a read through mmap makes no call at all
- **limits**: one single write lands whole, so a burst is as large as one write; the pace bounds what
  the run hands to the kernel, which flushes to disk in its own time
- **why not a pause by `/proc/<pid>/io`**: a poll, coarse, and it misses a process that exits
  between reads
- **rework**: clean — the enforcer of one key
- **confidence**: 95% — probed and ruled
- **where**: `1.vision.domain.subdomain=budget.key.md`; `1.vision.yield.md` q32; F25
- **verdict**: ruled 2026-12-28: writes only (S107). F25's read key closes with it
