---
from: enroll-impl-arch-defects/i004/nitpick.3
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# one composer for the upgrade snapshot masks, and one constant for the release age

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: `blackbox/.test/infra/asUpgradeSnapshotMasks.ts`, the snapshot sites of `upgrade.acceptance.test.ts`, and the `1440` of `jest.acceptance.globalSetup.ts`, `[case0]`, `[case2]`.

why not here: each mask in its own file and a composer touch every snapshot site of the upgrade suite, which this pull only edited for two cases. the age constant is needed by a root setup file and by two tests, so its home is a choice of its own.

- hazardous: no. a missed mask shows as a red snapshot
- pointless: no. the composer changes the call sites of more than this pull
- bothersome: no. the extant sites predate this pull

shape of the repair: `asUpgradeErrorSnapshot` composes the three masks in the one order that works; `RELEASE_AGE_MINUTES` is read by the setup and both tests.
