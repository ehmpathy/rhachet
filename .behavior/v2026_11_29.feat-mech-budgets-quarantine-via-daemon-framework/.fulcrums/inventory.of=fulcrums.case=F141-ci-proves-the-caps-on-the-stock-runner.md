# F141 — ci proves the caps on the stock runner, with one setup step

- **fork**: the tests need a user manager and a delegated cgroup, and no workflow sets one up. (a) skip them in ci;
  (b) one step on the `ubuntu-24.04` runner that starts the user manager; (c) a container with systemd inside
- **taken**: (b): `sudo loginctl enable-linger "$USER"`, then the shard runs under `systemd-run --user --scope`. root is ci's
  setup alone; no user of rhachet is asked for it (`[i001]`)
- **why not (a)**: a test that lacks what it needs fails loud here, never skips
- **what follows**: every cap, cron, and sock test sits in explicit shards, which run one at a time, since a burner beside a
  peer test would skew both
- **rework**: clean — one workflow step
- **confidence**: 70%: not run on a github runner yet. if the runner refuses, (c) is next
- **where**: `.github/workflows/.test.yml`; `jest.acceptance.shards.jsonc`; `jest.integration.shards.jsonc`
- **verdict**: best-guessed 2026-12-29
