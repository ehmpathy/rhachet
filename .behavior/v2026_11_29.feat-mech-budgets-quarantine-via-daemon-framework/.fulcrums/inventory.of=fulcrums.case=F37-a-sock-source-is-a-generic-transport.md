# F37 — a sock source is a generic transport

- **fork**: a sock names the source it subscribes to. (a) a generic transport: `from:` exactly one
  of `socket: <name>`, `webhook: { path }`, `websocket: { url }`; (b) a named supplier, such as
  `from: github`, where rhachet knows the service
- **taken**: (a). rhachet keeps no service-specific code: it listens on a path, dials a url, or
  serves a local socket, and hands each event to the run on stdin. what a github event means is the
  role's run to read. (b) would put each service's auth, signature check, and event shape in
  rhachet, one more per service. a keep never relays a feed into a sock; the sock is the
  subscription
- **rework**: clean — a named supplier, if it comes, is a new `from:` key beside the three
- **confidence**: 80% — the open part is how a webhook is authenticated (a shared secret in the
  mech's declaration, read by the supervisor) and where rhachet listens (a port, a tunnel); both
  are left to the blueprint
- **where**: `[i026]`, `[i012]`; `case=14` [t2]; `case=15`
- **verdict**: superseded by F40 — the `webhook` and `websocket` transports are razored out of
  rhachet; a sock's `from:` is one of three adapter contracts (`socket`, `onlylive`, `buffered`)
