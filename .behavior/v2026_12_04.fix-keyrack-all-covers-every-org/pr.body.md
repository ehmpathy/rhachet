## solution

an `@all` key now answers any org's demand. a read walks four shots, most specific first:

1. `<org>.<env>.<KEY>` — the slug as asked
2. `<org>.all.<KEY>` — its env=all twin
3. `@all.<env>.<KEY>` — the machine-wide key at the same env
4. `@all.all.<KEY>` — the machine-wide key at env=all

- an exact org key always wins (shot 1 outranks shot 3)
- another env or another key name never matches
- an `@all`, bare, or malformed slug skips shots 3 and 4

so `rhx keyrack source --env test --strict` passes for an `ahbode.test.OPENROUTER_API_KEY` demand when the host has only `@all.test.OPENROUTER_API_KEY`.

## how

- `getAllKeyrackProbeSlugs` is the one probe list every reader walks: the lookup, the enumeration, the daemon cache, the not-granted status probe
- `decideIsKeySlugEqual` (grant acceptance) now derives from that list rather than keeps a copy, so a fifth shot can never reach one reader and miss another
- new transformer `getKeySlugWithOrg` swaps the org of a slug; `getAllKeySlugsWithOrg` swaps it for a list
- the repo sweep (`get --for repo`, which `source` reads) keeps the `@all` answers to a real org's demands: `getAllKeyrackSlugsForOrgFilter` widens the org filter for that sweep alone. `list`, `status`, and `unlock` keep the plain filter. without it, an `@all` answer was dropped and `--strict` passed vacuously

## proof

- unit: probe list caselist (four shots in order, env=all collapse, sudo, `@allstar` is a real org, bare and malformed slugs), grant acceptance near-misses on env, name, and org, and the sweep filter (granted and absent attempts)
- acceptance, cli and sdk twins of `keyrack.all-covers-every-org`: `@all.test` only, `@all.all` only, both keys (exact wins), locked `@all` key (tip names unlock, the tip runs), near-misses refused under `--strict` with no value leaked. the cli twin also snaps the `get` render, which names the slug that served, and the `--org @all` narrow
- `keyrack.reach.machine-wide` [t4]: an org read at a reach now lands on the `@all` key cut for that reach, never its peer
- clamp bites: with shots 3 and 4 cut, 14 unit and 5 acceptance cases go red

## release notes, for the host that reads keys

- a repo that relied on `absent` for an `@all` key to fail a gate now passes. that is the wish, and it widens what a strict source accepts
- an org with no key of its own bills the `@all` key's owner. `rhx keyrack get` names the slug that served; `source` exports values alone
- a relock of `<org>.<env>.<KEY>` leaves `@all.<env>.<KEY>` unlocked, and it still answers. relock the `@all` key to cut the org off
- the `--org @all` empty-sweep notice no longer says "by construction": a repo sweep yields an `@all` key where one answers a demand
- amended contracts: `keyrack.reach.machine-wide` [t4] and the `awsParams` [case5] snapshot lose an `absent` entry

## after release, on each grove

the probe walk runs inside the long-lived keyrack daemon, which keeps the code it started with. after the upgrade, run once:

```sh
rhx keyrack daemon prune
```

a version handshake that ends this step ships as its own pr: `fix(keyrack): the daemon respawns on a version change`.

closes #913, closes #916

## pushback footnote

- `decideIsKeySlugEqual` keeps its own hand-built copy of the probe order — `src/domain.operations/keyrack/decideIsKeySlugEqual.ts:24`, and #913's cure says *mirror* it — overturned by read: `getAllKeyrackProbeSlugs.ts:6-12` says readers of the probe order must share one list because a copy *"cannot fail loud when it drifts"*; this is the reader that still copies, so it derives instead
