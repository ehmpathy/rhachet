# S107 — the write counter replaces the pipe, and disk rate is writes only

## .said

2026-12-28:

> sweet. so can we replace the pipe with the write counter? that seems like a great option. and yeah,
> disk.rate would only ever be write relevant imo

## .settled

- a disk size is enforced by the write counter; no piped writer
- `iron.disk.rate` caps writes, by sense; reads are not part of it

## .landed

| what | where |
|---|---|
| the write counter | F81; `a004`; `[i008]`, `[i005]`; q31 |
| writes only | F82; `g001`; q24, q32; requirement 28; the `iron` terms |
| a keep's disk key, raised by this | F87; q34 |
