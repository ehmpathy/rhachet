# F15: no test installs the packed tarball

## .the fork

- (a) an acceptance test that packs rhachet, installs the tarball into a fresh project via npm and pnpm (flat, `--ignore-scripts`, `--omit=optional`, `-g`), and runs `rhx`
- (b) the layouts are built by hand (`run.dispatch` `[case4]`: real bun, stub, variant, pnpm symlink, absent bun); the packlist is checked by `publish.files` and by the `.publish-npm.yml` step

## .taken: (b)

- each install layout reduces to one of the `[case4]` layouts the dispatcher sees: a real `bun.exe`, a stub with an `@oven` variant beside it, a stub alone, no bun
- `npm pack` and a registry-free install are not paved at this seat, and a real install per test run costs network and minutes
- the release itself is the first real install; the ci frozen install proves the lockfile

## .rework: clean

one new acceptance file; no code changes.

## .confidence: 75%

npm's flat layout under `-g` is read, not run.

## .where

`blackbox/cli/run.dispatch.acceptance.test.ts` `[case4]` · `blackbox/cli/publish.files.acceptance.test.ts` · `.github/workflows/.publish-npm.yml`

## .verdict

best-guessed.
