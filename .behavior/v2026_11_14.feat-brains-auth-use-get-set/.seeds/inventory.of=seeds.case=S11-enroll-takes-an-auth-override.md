# S11 — `rhx enroll --auth` is an auth override; `rhx brains auth use` swaps a clone's token

## .said

> i.e., `rhx enroll clone --auth $reach` should use that reach? or what
>
> and how would we be able to swap the token that a clone uses? e.g., `rhx brains auth xyz` ?
>
> ok, rhx brains auth use is great. `rhx enroll --auth` flag should also be supported, as an auth override
>
> yep

(commander, chat, 2026-11-23)

## .settled

- `rhx brains auth use --account <email> --scope @:<slug>` is how a clone's token is swapped
- `rhx enroll --auth <email>` is supported: an override that puts that account on the clone it spawns,
  whatever the nearer holders say

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | `enroll --auth` in the contract |
