# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | keep tsconfig commonjs over the template's node16 | clean | ruled (a) by human, see S1 | 90% |
| F2 | biome-ignore per regex over a biome.jsonc override | clean | best-guessed | 85% |
| F3 | CI's thorough run over a local full sweep (stone 3.1 step 1) | clean | best-guessed | 85% |
| F4 | hold the last dep cycle (D7) for upstream releases, over a prod-dep exclude | clean | owner moved to the director (S3): cure in tree, no exclude, no overrule; see F6 | 80% |
| F5 | keep the `declastruct-aws` devDep exclude, though the yaml prose says third-party only | clean | stands as best-guessed, see S2; exclude scope rides the commander ask | 75% |
| F6 | cure D7 by two upstream patch releases, over a pnpm override | clean | open, proposed to the director (S3) | 90% |
