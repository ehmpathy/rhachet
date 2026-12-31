# rule.forbid.suppliers-unhalted-at-introspection

> **a supplier whose role holds a content defect cannot publish it. `rhx repo introspect` refuses
> every kind a consumer's boot would set aside.**

the consumer's stop is silent on a supplier's file (`rule.forbid.consumers-who-suffer-for-supplier-sins`),
so the supplier's own gate is the one place that defect is caught. a gate that lets one kind through
ships it to every consumer, where no one who can solve it will ever see it.

## .what introspect refuses

every `RoleContentDefectKind`, through the same detectors the birth uses
(`getAllRegistryRoleContentDefects`):

| kind | refused when |
|---|---|
| `orphan-min` | a brief `.md.min` with no `.md` source beside it |
| `boundary-literal` | a file the boot says holds the cache boundary literal |
| `spec-unparsed` | a `boot.yml` that will not parse, or fails its schema |

a ref-only brief that quotes the literal passes: only a said file reaches the system prompt.

## .why one detector

a gate with its own detector drifts from the birth's: a kind the birth sets aside and the gate
misses ships silently. the gate reads the birth's detectors, so a new kind joins both at once.

## .the test

> **would a consumer's boot set aside aught in this role?**

yes → introspect refuses, names each file and kind, and writes no manifest

| when… | then… |
|---|---|
| you add a `RoleContentDefectKind` | 🔴 the strongest cue. the introspect clamp keys by every kind, so a kind with no case fails the type check |
| a kind seems too minor to refuse at publish | it is not minor to the consumer who cannot solve it |
| introspect refuses a supplier's own repo | solve the file it names; never skip the gate |

## .enforcement

- a content defect kind that introspect lets through = **blocker**
- a gate detector apart from the birth's = **blocker**

## .see also

- `rule.forbid.consumers-who-suffer-for-supplier-sins` — the peer: why the consumer's stop is silent
- `rule.forbid.content-checks-that-halt-enroll` — the birth sets aside; the publish refuses
- `src/contract/cli/invokeRepoIntrospect.integration.test.ts` `[t16.*]` — the clamp per kind
