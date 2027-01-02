---
disputes: ergo-acceptance-journey-coverage/i002/nitpick.18
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F509: an unknown key of a built file names the version that wrote it

- **the fork:** in a file that rhachet wrote, a key it doesn't know is either a typo or a key of a later rhachet. a name near one of ours doesn't tell which: `jitter` is near `filter` by chance
  (a) say the near name alone; (b) say the version alone; (c) say both
- **taken:** (c) for a file with a version in its head, the near name first. at a role's own build there is no head yet, so its author reads the near name alone
- reachable: yes. a package built by a later rhachet, installed beside this one
- rational: yes. it happens whenever the shape of `mech.yml` grows and a package is upgraded first
- relevant: no. the concern was that an author's own typo was told as a later version's key; `rhx repo introspect` says no version now, so that no longer occurs
- baseless: no. `asRoleMechManifestOfYaml.test.ts` has all three texts whole: near by chance, near none, and a typo
- reckless: no. the key is skipped either way, and the rest of the role's mechs stand
- orphaned: no. none, the repair landed here
- **confidence:** 90%. a consumer who meets a typo of a package's author reads one clause of no use, and it starts with a "where"
- **where:** `src/domain.operations/mech/manifest/asLackOfMechYamlKey.ts`
- **verdict:** null
