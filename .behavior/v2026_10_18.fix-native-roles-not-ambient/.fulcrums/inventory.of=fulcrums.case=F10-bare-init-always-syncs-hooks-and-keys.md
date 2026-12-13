# F10: a bare `rhx init` always syncs hooks and the keyrack manifest

- **the case** — `prepare:rhachet` carried `--keys --hooks` beside its role list. with the list gone (S7),
  where do those flags live?
- **the fork** — (a) a bare `rhx init` always syncs hooks and extends the keyrack manifest from the
  record's roles; (b) keep the flags, `rhachet init --keys --hooks`
- **taken** — (a). the wisher's words are "just `rhx init`". every consumer today passes both; a role
  boots with no hooks and no keys only by mistake. `--keys` today refuses without `--roles`, since it needs
  the role list — the record now supplies it
- **scope** — the record path alone. a repo that declares `.agent/actors.yml` takes its roles from the
  manifest, which is its own replay, and keeps the keys on `--keys` as before; that path is unchanged
- **rework** — clean. the flags may stay as accepted no-ops for one release, so an old `prepare` still runs
- **confidence** — 80%
- **verdict** — ruled 2026-10-19: agreed by the wisher, the no-op flags for one release included
