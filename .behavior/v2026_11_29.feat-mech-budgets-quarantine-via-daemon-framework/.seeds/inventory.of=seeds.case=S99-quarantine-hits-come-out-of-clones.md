# S99 — quarantine hits come out of clones; a director grades their severity

## .said

lets consider quarantine events under clone lifecycle streams for now. those events are triggered by a clone each time, so they will come out of clones

it will indicate how often a quarantine is hit by clones due to its origin from the clone lifecycle streams

knowhatimean?

if only one clone hits that quarantine is very different than if 50 hit it every 5 seconds. different grades of severity

would be important to help a director triage

knowhatimean?

catch that experience too

## .settled

- quarantine is a member of `clone.lifecycle.stream`, not a peer stream of a mech; no
  `mech.lifecycle.stream`
- each hit comes out of the clone that caused it: the run that writes the marker, and every run
  refused by it. so the stream says how often each quarantine is hit, and by which clones
- severity is the subscriber's to grade, from raw hits: breadth (distinct clones) and rate (hits
  per window). one clone once is a note; fifty clones every 5 seconds is a fire
- a director's triage of quarantine hits is a demo experience of this behavior: what its sock does
  with a lone hit and with a storm

## .landed

| where | what |
|---|---|
| `define.clone.lifecycle.streams.md` | quarantine as a member; hits; severity by breadth and rate |
| `.dream/v2026_12_10.todo.breach-stream.md` | the hit event; `--on @:*` |
| `1.vision.experience.case=18.a-director-triages-quarantine-hits.md` | the demo |
| `1.vision.experience.case=_.md` | the `triage.*` cells |
