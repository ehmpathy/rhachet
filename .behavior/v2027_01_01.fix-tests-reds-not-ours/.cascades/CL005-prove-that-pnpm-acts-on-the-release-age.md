---
from: enroll-impl-behavior-intent/i004/nitpick.1
repo: ehmpathy/rhachet
task: dropped. repaired in this pull by src/.test/pnpmActsOnReleaseAge.integration.test.ts, a real pnpm against a scene registry with a young unserved latest
hazardous: no
pointless: no
bothersome: no
---
# prove in a hermetic test that pnpm acts on the release age

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: a new integration test beside `upgrade.release-unserved.integration.test.ts`.

why not here: the env arrives at pnpm, and two links pin that. that pnpm acts on it rests on the measure in the vision (pnpm 10.24.0, a young `latest`). a test of that needs a local registry that serves a young `latest` with a tarball that 404s, which is new test infra.

- hazardous: no. were a later pnpm to ignore the age, the flake returns as a red suite in the lag window, as it was before this pull
- pointless: no. the local registry is work of its own
- bothersome: no. no later work in this pull is built on it

shape of the repair: a local registry with a young `latest`, real pnpm with the age set, an assert that the older release lands.
