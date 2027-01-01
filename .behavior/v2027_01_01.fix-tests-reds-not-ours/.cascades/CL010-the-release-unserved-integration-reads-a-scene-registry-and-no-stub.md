---
from: mech-test-scope-purity/i001/blocker.1
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# the release-unserved integration reads a scene registry, and no pnpm stub

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: `blackbox/cli/upgrade.release-unserved.integration.test.ts` and `src/.test/pnpmActsOnReleaseAge.integration.test.ts`.

why not here: `rhx upgrade` installs `rhachet` with its whole dependency graph, so a scene registry for it needs more than the one hand-built package the scene of `pnpmActsOnReleaseAge` serves. that is new infra, and the real pnpm already pins the words of the 404 in the scene test.

- hazardous: no. the words of the real 404 are pinned by the scene test, and the stub pins the argv, the branch and the frame
- pointless: no. the repair is a scene with the dependency graph of the fixture
- bothersome: no. no work of this pull is built on it

shape of the repair: serve the fixture repo a registry whose `latest` tarball answers 404, point the cli at it with `npm_config_registry`, and drop the stub.
