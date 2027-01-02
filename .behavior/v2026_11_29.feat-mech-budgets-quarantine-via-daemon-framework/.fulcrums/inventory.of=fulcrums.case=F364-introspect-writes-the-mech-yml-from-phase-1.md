---
rework: clean
revoke: two-way
---

# F364 — `repo introspect` writes the `mech.yml` from phase 1, and never over one a person wrote

- **the fork:** the roadmap has the manifest name a role's `mech.yml` in phase 1, and the file written in phase 9. in between, a `rhachet.repo.yml` would name a file that is not there. and no one says where that file goes, nor what comes of one that is there already
- **taken:**
  1. introspect writes it now, before the manifest that names it. its checks of the content stay in phase 9
  2. it goes beside the role's readme, where its `boot.yml` and `keyrack.yml` are
  3. one with no `generated` header was written by a person: the build is refused, exit 2, and says to keep one of the two. it is a publisher's build alone, so no init meets it
- **why:** a phase has to work as it stands. and to write over a person's file loses what only they had
- **what it costs:** phase 9 is one line smaller
- **confidence:** 95%
- **where:** `src/domain.operations/mech/manifest/setMechFileOfRole.ts`, `src/contract/cli/invokeRepoIntrospect.ts`; roadmap phases 1 and 9
- **verdict:** null
