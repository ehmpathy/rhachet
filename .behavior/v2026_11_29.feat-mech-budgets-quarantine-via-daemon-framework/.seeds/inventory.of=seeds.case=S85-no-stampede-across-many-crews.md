# S85 — no stampede across many crews

## .said

also, we cant have a stampede, know what i mean?

e.g., a director has 30 crews. they're gonna have a tick every minute x30 ?

## .settled

a director's watch over many crews costs per transition, never per crew per tick. 30 crews must
not mean 30 wakes a minute; a burst of facts must not mean a burst of runs.

## .landed

| where | what |
|---|---|
| F60 `.no stampede` | facts as edges; a subscription names its facts; one run in flight per sock copy, the backlog taken as one batch |
| F60 `.via exchange cursors` | one inotify watch per crew, one read per growth shared by every cursor; the sink is only a named subscriber's sock copy |
