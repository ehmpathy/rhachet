# F6 — a pin does not survive a rebind

- fork: a rebind of a dead slug mints a fresh serial dir (`genCloneOndisk.ts:178`), so a serial-dir pin is left behind. options: (a) not carried, and the rebind says so; (b) carried to the new serial, and the spawn starts on the pinned choice
- taken: (a) for v1, with a loud stderr notice that names the prior choice and the re-pin command (case=5), so the drop is never silent. (b) needs the spawn to apply the choice, else the record says opus while the brain runs the default — a pin that lies
- rework: clean — a carry step in `genCloneOndisk` plus a `--model` passthrough on rebind
- confidence: 60%, since a director seat that crashes and re-spawns is exactly the seat the wish protects
- where: inventory row #22
- verdict: open
