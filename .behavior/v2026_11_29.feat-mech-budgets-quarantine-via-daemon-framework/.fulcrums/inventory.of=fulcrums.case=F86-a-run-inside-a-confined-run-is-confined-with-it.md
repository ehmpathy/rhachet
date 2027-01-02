# F86 — a run inside a confined run is confined with it

- **fork**: a skill with `iron.disk.size` calls a second skill through `rhx`. a landlock rule only
  ever tightens, so the inner run cannot write to its own dir (probed: denied), nor can the inner
  `rhx` append to the run ledger. (a) accept it: the inner run writes only where its caller may;
  (b) the outer invoker, which is not confined, starts the inner run as a peer; (c) refuse the
  inner call
- **best guess**: (a). a mech that caps its disk is a leaf: it owns one dir and writes there. one that
  calls others leaves the key off, and each of them declares its own
  - the run ledger still gets its record: the outer invoker opens it before the clamp and passes the
    open file down, which landlock leaves usable (from its docs; to probe)
  - a strike of the inner run lands the same way; the outer invoker writes the marker at its exit
  - a keep it starts is confined for life too, so a skill that calls a keep leaves the key off;
    a keep called from a confined run is refused at the call, exit 2 (F87)
- **why not (b)**: a second start path, with its own node, timers, and exit code to carry back
- **why not (c)**: a read-only inner call is harmless, and a refusal breaks it for naught
- **rework**: clean — no code yet; (b) stays open if a real role needs it
- **confidence**: 90% — ruled; the open-file handoff for the ledger is still to probe
- **the handoff, probed** (F161, 2026-12-30): not an open file but a unix socket. the outer gate gives the inner run a gate of its own, so its
  record, strike, caps, and place all land
- **where**: `1.vision.yield.md`; `a004`
- **verdict**: ruled 2026-12-28: (a), as proposed (S106). amended 2026-12-29: whether a mech that invokes others
  sets the key is its author's choice, never a rule; the docs say only what it does (S131)
