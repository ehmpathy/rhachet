# S178 — the gate is in rust

## .said

2026-12-30, on the c files of `native/`:

> also, why C instead of Rust?

> rust seems more maintainable

and once it was rust:

> hey so why do we need rust here? is it for efficiency? or is there some other constraint? i like it, just was surprised

## .settled

- the gate is written in rust, since it is easier to keep right at the same speed
- it is native by constraint first, and for efficiency second: bun can't start a process inside its node, take a lock the kernel frees, or put on the disk keys' filters; and it
  costs some 25 ms per start

## .landed

- F341, which amends F135
- blueprint, "the run gate", and the filediff's `native/`
- `rhx mech.gate.rust.probe`
