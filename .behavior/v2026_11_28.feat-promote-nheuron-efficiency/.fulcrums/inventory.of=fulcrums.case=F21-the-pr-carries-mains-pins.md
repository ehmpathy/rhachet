# F21 — the pr carries main's dependency pins

## .the fork

16181bed carried pin moves no stone asked for: rhachet-roles-ehmpathy 1.43.0 → 1.44.1,
rhachet-roles-bhuild 0.24.0 → 0.26.0, two more roles and a build step in `prepare:rhachet`, and
`rhachet-artifact-git` moved from dependencies to devDependencies. CI went red on about fifteen
snapshots, each a count or a permission that the newer roles add. either resnap to the newer
roles, or put main's pins back.

## .taken, why

main's pins, byte for byte (`package.json`, `pnpm-lock.yaml`). the role bumps are another change's
scope, and they hide this pr's own snapshot moves among theirs. the `rhachet-artifact-git` move
would break a consumer: prod code imports it at runtime (`useTemplate`, `getRoleBriefs`,
`invokeRepoCompile`).

## .rework

clean: a later pr bumps the roles and resnaps on its own.

## .confidence

90%. the bump may have been a deliberate ride-along; no route record says so.

## .where

- `package.json`, `pnpm-lock.yaml`
