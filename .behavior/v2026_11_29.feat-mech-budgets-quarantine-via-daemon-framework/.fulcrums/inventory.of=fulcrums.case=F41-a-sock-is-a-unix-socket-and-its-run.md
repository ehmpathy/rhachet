# F41 — a sock is a unix socket and its run

- **fork**: (a) a sock keeps the upstream itself, through source tiers and supplier adapters
  declared in `mech.yml` (F40); (b) a sock is a unix socket and its run, and downstream feeds the
  socket
- **taken**: (b). a sock declares `uri` (`socket://@tree/.socks/…`; ~~or `socket://@clone/.socks/…`~~, superseded by
  F121: a stream has one socket per tree, for clones too) and `run`, and an optional `budget`. rhachet binds the socket, keeps each event on disk, and runs
  once per event. a publisher (a keep, a cron, a hook, any process on the box) feeds it, buffers or
  replays from its own watermark, and checks its upstream's auth
- **why**: (a) put rhachet on the path of every upstream and overfit `mech.yml`; (b) keeps rhachet
  an adapter framework, and every language can write to a unix socket
- **supersedes**: F35, F37, F38, F40
- **rework**: clean — the sock brief, the sock term, `subdomain=role.mech.sock`
- **confidence**: 95%
- **where**: `catalog.of=mech.kind=sock.md`; `[i017]` to `[i019]`; `g007`
- **verdict**: ruled by the wisher. its `uri` is a `source` and its `run` an `invoke` since F89, F90
