# S61 — socks and crons install as peers of hooks

## .said

why would we have both rhx daemon and rhx sock? seems weird; [quotes the proposal: `rhx daemon set
--mech sock.github.events` binds the socket; from then on, every line written to it becomes one run of
`rhx git.pull.on-event`] why would we allow random sets outside rhx inits? or rhx roles init --socks,
to mirror rhx roles init --hooks? we should basically treat socks and crons as an exact peer of hooks

same as hooks

## .settled

a cron or a sock installs as a hook does: declared by its role, registered by `rhx init --crons
--socks`, removed with the role. no verb sets or dels one at runtime; `rhx daemon` goes.

## .landed

| where | what |
|---|---|
| F31 superseded; F47, F48 | how a cron or sock installs |
| the yield | `rhx init --hooks --crons --socks`; no runtime set |
| the sock and cron catalogs | `.the install — a peer of hooks` |
| `case=6`, `case=14`, `case=15` | installed by `rhx init` |
