# F38 — a webhook reaches the box only over a connection it dials

- **fork**: how a `webhook` source reaches a box that opens no inbound port (`[i017]`):
  - (a) **tunnel**: the supervisor dials a relay or tunnel (`gh webhook forward`, a smee-style relay,
    a cloudflare or tailscale tunnel); the provider's edge owns the public url and tls, and replays
    each delivery down the outbound connection. a delivery sent while the box is off is lost, unless
    the service redelivers
  - (b) **queue**: the service posts to a managed endpoint the role's infra owns (an api gateway or
    function url into a queue); the supervisor long-polls the queue over https. deliveries wait while
    the box is off, and the queue's own dedupe and retention apply
  - (c) **direct listener**: rhachet binds a port behind a tls proxy, with signature checks and the
    service's published ip ranges. forbidden by `[i017]` on a dev box; out of scope
- **taken**: both (a) and (b), as the two ways a `webhook` source may arrive: (a) for dev, (b) for
  long use. the transport stays generic: the sock names the relay url or the queue url, never a
  service
- **also open here**: the event byte cap and the rate default (`[i017]`), set at criteria from a
  measure of real github deliveries
- **rework**: clean — a field under `from.webhook`
- **confidence**: 70% — (b) brings a cloud resource a role must provision; the wisher may prefer
  only (a) in this pr
- **where**: yield `.the daemon framework`; `[i017]`; `case=15`
- **verdict**: ruled by the wisher — (a) the tunnel ships in this pr, so `gh webhook forward` works
  at once; (b) the queue is caught as a dream (`dreams/v2026_12_01.feat.sock-webhook-via-a-queue.md`).
  byte cap and rate default stay open, for criteria
- **verdict**: superseded by F40 — the tunnel and the queue are now both supplier adapters behind
  `onlylive` and `buffered`; the `buffered` contract ships in this pr
