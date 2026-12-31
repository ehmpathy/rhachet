# S6 — watch the transcript in the clone process; no tie to the socket server

## .said

we only care about clones, yes. why wouldn't we just read the transcript? also, why does it need to be connected with the socket server? can't we just do this? — that process could fs.watch (inotify) the transcript and append each new human line to the intake the moment it lands. no hook and no per-stop spawn.

## .settled

- scope is clones only; a seat with no clone gets no stream
- the source is the transcript itself, read as it grows
- the clone's own process watches it with `fs.watch` (inotify on linux); no hook, no per-stop spawn
- the watch has no tie to the clone's socket server

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` § how it works | the watch in the clone process |
| `.fulcrums/…case=F21-…` | the host of the watch |
