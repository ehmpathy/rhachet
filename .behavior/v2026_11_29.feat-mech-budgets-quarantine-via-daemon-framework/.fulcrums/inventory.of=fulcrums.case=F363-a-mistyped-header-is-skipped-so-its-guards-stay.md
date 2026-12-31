---
rework: clean
revoke: two-way
---

# F363 — a mistyped header is `skipped`, so the guards under it stay

- **the fork:** usecase 15 says that a header or a kind that names what does not exist is ignored. `trigs:` for `triggs:` is such a header, and each guard of that role is under it. ignored, the role reads as one with no hooks, and its guards are taken away by a typo
- **taken:**
  1. a header (`trigs:`), a kind (`hooks:`), and a list or a group that is not one are `skipped`. so the role is `unread` for whatever it had there, and that stays till the file is fixed (F230)
  2. a key this rhachet doesn't know, in a file with a `generated` header, names the version that wrote it, and says that `rhx upgrade` gets one that reads it, if that one is later. the two versions are never compared: the parser would have to know its own
  3. an entry of a mod has its role's `filter` written out again, as one shape in all three places asks
- **why:** a guard that is wrong never goes away: contract 5 says so of an entry, and a header is every entry at once
- **what it costs:** a role that did mean to drop its hooks, and left a typo in the file, has them till the typo is mended. a stop says so
- **confidence:** 95%
- **where:** `src/domain.operations/mech/manifest/`; the blueprint's contract 5; usecase 15
- **verdict:** null
