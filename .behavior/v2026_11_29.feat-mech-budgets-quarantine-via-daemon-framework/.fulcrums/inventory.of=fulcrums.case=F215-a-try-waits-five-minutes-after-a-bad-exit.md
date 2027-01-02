# F215 — a try waits five minutes after a bad exit → withdrawn

- **withdrawn**, 2026-12-30, the day it was written. a peer review found that it broke what F51 settled, "the next event's run drains every unrun event": an event fails once, a second one
  comes two minutes later and passes it by, the stream goes quiet, and the first one waits for hours, untold
- **what it was**: a wake left an event be for 5 minutes after a run of it ended with a bad exit, so an outage of ten seconds on a busy stream wouldn't spend all three tries
- **what covers that now**: F220. a wake in an outage gives up on ten events at most, and the rest are served by one run once the upstream is back. those ten are told of, with one command that
  serves them
- **the lesson**: a wait with no timer behind it is a wait for whatever comes next, and on a quiet stream naught does
