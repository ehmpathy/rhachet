---
disputes: ergo-acceptance-journey-coverage/i002/nitpick.18
rework: clean
revoke: two-way
confidence: 70%
verdict: null
---
# F509: an unknown key of a built file names the version that wrote it

- **the fork:** at a role's own build, a typo in a key is told with "rhachet x wrote this file; if that is later than the one here", and with no `did you mean`.
  (a) hand the version that runs down to each reader of a key, so a build's own typo has the near name; (b) leave it
- **taken:** (b). the line names the key, and each key that is allowed there, so the right one is in view
- reachable: yes. `rhx repo introspect` of a role with `tmie` in its build says it
- rational: no. a build is typed: `Role.build` in typescript refuses an unknown key before introspect ever reads it, so only an untyped build meets this
- relevant: no. no promise says that a near name is told; `[i015]` asks that a later version be named, and it is
- baseless: no. checked `asLackOfMechYamlKey.ts` and the seven files that call it, and that `Role.mech` is typed as `RoleMechManifest`: (a) would take one more input through each
- reckless: no. the build is refused either way, and naught ships
- orphaned: no. none, the message is right about the key, and its one surplus clause starts with an `if`
- **confidence:** 70%. low, since the clause is of no use to that author
- **where:** `src/domain.operations/mech/manifest/asLackOfMechYamlKey.ts`
- **verdict:** null
