# F5 — the prompt renders on stdout, inside the extant tree

**the fork:** (a) stdout, as a branch of the `🔓 keyrack unlock` / `🔐 keyrack set` treestruct ·
(b) stderr, live, as #499 asks.

**taken:** (a). the extant unlock recovery tree and the guided wizard both print to stdout via
`console.log`; the url + code are progress inside that tree, not an error. a robot captures both
streams either way.

**rework:** clean — one writer inside the shared operation.

**confidence 80%:** a caller that pipes stdout into a parser would swallow the prompt. checked
(self-review has-questioned-questions): `keyrack get --unlock` does reach the login —
`invokeKeyrack.ts:636,736` pass `with.unlock` into `getKeyrackKeyGrants.ts:221`, which calls
`unlockKeyrackKeys` → the vault adapter's `unlock`, whose recovery tree already prints to stdout
(`vaultAdapterAwsConfig.ts:500`). so `get --unlock --output value|json` mixes a tree into a payload
**today**, before this route. the prompt rides that extant channel; the payload split lands in
this pr — `withConsoleLogOnStderr` routes the tree to stderr whenever `get --unlock` emits a
`value` or `json` payload, so stdout carries the payload alone. under F9 such a caller has no tty, so it gets the detach path and exit 2 — the payload is never
mistaken for a granted value.

**where:** the shared operation's render.
