---
rework: clean
revoke: two-way
---
# F007 · a linked ref names a dir slug, so it carries no focus suffix

- disputes: behavior-intent-coverage/i001/blocker.6
- the fork: strip a `::focus` suffix in `getAllRoleTokensLinked`, and test a focused role, or leave the token as the ref names it
- taken: leave it. `getAllLinkedRoleRefs` reads the link dirs under `.agent/`, and a dir is named `role=<slug>`. a focus is chosen at enroll (`--roles mechanic::flow`) and never becomes a link dir, so no ref can carry `::`
- reachable: no. no step from a link dir to a ref with a suffix
- rational: no. there is no such ref in any tree
- relevant: yes. the vision edge case says a role at a focus is kept, and it is kept, since its link is the bare slug
- rework: clean, a strip and a test
- revoke: two-way
- confidence: 88%
- orphaned: none
- verdict: null
