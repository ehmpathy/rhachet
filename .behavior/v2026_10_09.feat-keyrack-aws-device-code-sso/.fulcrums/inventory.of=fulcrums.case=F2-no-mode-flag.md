# F2 — no cli mode flag

**the fork:** (a) no flag; the box's capability decides whether a browser opens · (b) a
`--use-device-code` / `--no-use-device-code` flag on `keyrack unlock|set` that overrides (#499).

**taken:** (a). under F1 the flow never changes, only whether a browser launch is tried; a wrong
guess there costs one tab on a screen nobody watches, since the url + code always print. a flag
would guard a decision that no longer has a harmful outcome. #430 asks for "no mode flag to
remember".

**rework:** clean — add an option to the shared operation's input and plumb it from the cli.

**confidence 75%:** #499 asks for the flag explicitly; if F1 flips to (b), the flag earns its keep
again, since then a wrong guess picks an uncompletable pkce flow.

**where:** `invokeKeyrack.ts` options; the shared operation's input.
