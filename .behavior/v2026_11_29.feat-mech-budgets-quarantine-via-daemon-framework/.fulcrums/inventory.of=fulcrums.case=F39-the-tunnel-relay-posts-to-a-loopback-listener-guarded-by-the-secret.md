# F39 — the tunnel relay posts to a loopback listener, guarded by the webhook secret

- **the facts** (cli/gh-webhook `webhook/forward.go`, main, read 2026-12-02):
  - it creates a dev hook on `--repo` or `--org` with the gh token, then dials github's websocket;
    outbound only
  - with `--url`, it posts each delivery, all headers kept (`X-Hub-Signature-256`,
    `X-GitHub-Delivery`, `X-GitHub-Event`), to that url
  - with no `--url`, it writes only the body to stdout; the headers are lost, and the event type
    goes to stderr apart
  - `--secret` sets the hook's secret, so each delivery carries its hmac
  - it retries a dropped websocket 3 times, 5s apart, then exits
- **fork**:
  - (a) `--url` to a loopback listener the supervisor binds per sock (`127.0.0.1`, a random port and
    a random path), with `--secret` from keyrack. every check of `[i017]` stays. `[i017]` must say
    "no port reachable off the box"; a local process could reach the port, but cannot forge an hmac
  - (b) stdout, no port. `[i017]` stays as written, but the signature and delivery id are lost:
    authenticity rests on gh's own tls channel, dedupe on a hash of the body, and the event type on
    the body's shape
  - (c) a websocket client inside rhachet that speaks github's dev-hook protocol: no port, no gh
    extension, all headers kept; but a service-specific protocol in the framework (against F37), on
    an api github marks for development
- **taken**: (a). it keeps every event check, needs no service code in rhachet, and the relay stays a
  declared command the sock names, which the supervisor starts with the url and secret it injects
- **work it implies**: the supervisor starts the relay as its own child per set sock, restarts it
  with backoff when it exits, and stops it at `del`. a sock declares the relay command; rhachet
  checks `gh` and the extension are present, else fails fast with the install hint
- **rework**: clean — the text of `[i017]` and one field under `from.webhook`
- **confidence**: 70% — (a) amends a declared invariant; the wisher may prefer (b) for a strict no-port
- **where**: `[i017]`; yield `.the daemon framework`; `catalog.of=mech.kind=sock.md`
- **verdict**: open — for the wisher
