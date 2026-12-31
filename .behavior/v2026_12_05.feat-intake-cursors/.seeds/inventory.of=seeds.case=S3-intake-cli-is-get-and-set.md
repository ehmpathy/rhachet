# S3 — the intake cli is get and set

## .said

rhx clone intake is the proper prefix

what the [expletive] is get|read|ack. why would get read it with a flag. and set for ack?

## .settled

- the cli lives under `rhx clone intake`
- two verbs, the house grammar: `get` reads (`--for <consumer>` narrows it to the entries past that cursor, and moves naught); `set --as absorbed --for <consumer>` moves that consumer's cursor
- no `read` verb, no `ack` verb

## .landed

| where | what |
|---|---|
| `rhx clone intake get [--for <consumer>]` | the intake, or one consumer's entries past its cursor |
| `rhx clone intake set --as absorbed --for <consumer> [--through <id>]` | the cursor moved forward, through the last entry by default |
| `.fulcrums/…case=F9-intake-cli-under-clone.md` | ruled |
