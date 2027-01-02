---
rework: clean
revoke: two-way
---
# F016 · the keeps and the gates of the drop are proven at the unit grain

- disputes: behavior-intent-coverage/i002/nitpick.2, behavior-intent-coverage/i002/nitpick.3
- the fork: add acceptance cases (a linked role in the repo actor file; an `actors.yml` repo; a non-repo actor), or keep the proof at the unit grain
- taken: keep it. `getOneRoleNotLinkedOfHook`, `asHooksWithoutRolesNotLinked` and `asRulesWithoutRolesNotLinked` each prove that a hook of a linked role stays, with a named case. the two gates fall back to the extant path, which every extant enroll and actor test drives; the acceptance case 4 proves the refusal a real blend meets
- reachable: yes. a gate inverted would drop in the wrong place
- rational: no. a gate of two plain conditions, each driven by the extant suites on the actor path
- relevant: no. the vision edge cases say "no drop, no line", the behavior of the extant path
- rework: clean, two acceptance cases
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
