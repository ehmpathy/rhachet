# F2 — a pid that outlives its run is killed and struck

- **fork**: when a run exits and a pid the watcher saw in its tree still lives (reparented to init or not), the invoker (a) kills it and strikes, (b) kills it and warns, or (c) refuses only at the next run
- **taken**: (a) kill and strike `key: orphan` — the wish says an unframed daemon is "refused or killed", and a kill with no strike would let a loop-spawner re-birth forever with no quarantine
- **rework**: clean — the strike write is one call at the detect site
- **confidence**: 75% — the seen set (F6) catches a `setsid` child only if a 0.2s sample met it before it reparented; the land gate is the second net for the gap
- **where**: `1.vision.experience.case=_.md` cells `frame.*`; `case=7`
- **verdict**: open
