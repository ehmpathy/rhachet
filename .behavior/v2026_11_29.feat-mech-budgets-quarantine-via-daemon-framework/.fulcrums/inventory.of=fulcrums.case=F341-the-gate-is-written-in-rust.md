---
rework: clean
revoke: two-way
---

# F341 — the gate is written in rust

- **fork**: F135 settled that the gate is a native program. in which language? (a) c; (b) rust
- **taken**: (b), one crate in `native/`, built by cargo, linked static, shipped beside the `.bc` files as `bin/mech.gate`
- **why native at all** is F135's, and stands: a process that starts inside its node, a lock the kernel frees, and the disk keys' filters are out of bun's reach; and a bun start costs
  some 25 ms, ten times per tool call
- **why rust**
  - it is easier to keep right. a file closes by itself, and is closed to a child by default. a `match` has to cover each way a run may end, so a new one that is forgotten fails the
    build. a name that is cut to fit has a checked length
  - `unsafe` is in one file, `sys.rs`; every other forbids it. so a reviewer knows where a mistake could corrupt memory
  - it costs no speed, as measured
- **why c was there**: F135 weighed bash, bun, `systemd-run`, and native, and assumed some 900 lines of c. it is 16 files now, and rust had never been weighed
- **probed**, `rhx mech.gate.rust.probe --runs 1000`, one gate in each, on linux 6.8, 36 cores, load 8:

  | measure | c | rust |
  |---|---|---|
  | cpu it adds per run | 2,577 µs | 2,587 µs |
  | ram while it waits | 315 KiB | 337 KiB |
  | cpu while it waits | 0 | 0 |
  | size, static | 819 KiB | 1,040 KiB |
  | six ways for a run to end | as wanted | the same |
  | signals its caller ignores | passed on alike | the same |

- **settled with it**
  - `#![no_main]`: rust's own start ignores SIGPIPE, and a skill would inherit that. it also costs some 200 µs
  - `panic = "abort"`, and no thread: the gate forks, and goes on in the child without an exec
  - `libc` is the one crate at most, its version fixed by `Cargo.lock`, and the toolchain by `rust-toolchain.toml`
- **what it costs**: the build needs cargo, where it needed gcc. an install needs neither. the binary is some 220 KiB larger
- **unproven**: that github's ubuntu runners have cargo as they come. where they don't, the workflow installs the toolchain
- **amends**: F135, its language and its build. where F147, F152, F306, F315, or F326 speak of c, read rust
- **confidence**: 95%
- **where**: the blueprint, "the run gate", the filediff's `native/`; `.agent/repo=.this/role=any/skills/mech.gate.rust.probe.sh`
- **verdict**: ruled by the wisher, 2026-12-30, once measured
