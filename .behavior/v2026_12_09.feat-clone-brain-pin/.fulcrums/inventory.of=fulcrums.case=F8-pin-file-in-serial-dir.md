# F8 — pin at `clones/serial=<uuid>/brain.pin.json`

- fork: (a) a new file in the clone's serial dir; (b) a field on `identity.json`; (c) the actor dir
- taken: (a). `identity.json` holds durable identity only; the actor dir is shared by every clone, and a pin is per seat
- rework: clean — one path constant
- confidence: 90%
- where: `1.vision.yield.md` .the pin record
- verdict: open
