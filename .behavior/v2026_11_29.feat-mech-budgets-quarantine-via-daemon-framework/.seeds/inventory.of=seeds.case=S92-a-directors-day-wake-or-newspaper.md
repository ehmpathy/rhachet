# S92 — a director's day: wake, or the newspaper

## .said

ok, so lets actually enbrief some demo experiences in the behavior so that we can verify we support them. imagine a usecase, director, they have a sock on idle events which wakes them to act immediately after 30min, or which just writes to their newspaper file mechanically that they then review on a 15min cron. they also have a sock on permission requests, which wakes them immediately. and they have a sock on the pull approvals for the crews they track, goes to the newspaper. and, of course a sock on the phone line. wakes them immediately. ;;; know what i mean?

## .settled

a director's day is a demo experience of the vision: four socks and one cron. each event either
wakes the director at once or is written to the director's newspaper, a file the director reads on
a 15-minute cron. the idle sock shows both reactions.

| source | sock | reaction |
|---|---|---|
| a crew idle 30 minutes | the idleness stream | wake, or the newspaper |
| a crew's permission request | the liveness stream (→ DEAF) | wake |
| a pull approval on a tracked crew's pull | a github publisher | the newspaper |
| the phone line | phone texts | wake |
| the newspaper review | a 15-minute cron | wake with a digest, if aught is new |

## .landed

| where | what |
|---|---|
| `1.vision.experience.case=17.a-directors-day.md` | the demo |
| `1.vision.experience.case=_.md`, `.dimensions.md` | the cells, and the source and reaction axes |
| F63 | how a run wakes its own seat; the newspaper's home; why the review is a cron |
